"use client";

import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { clusterDataUrl, markerDataUrl } from "@/lib/markers";
import type { IncidentFeature } from "@/lib/types";

type CesiumModule = typeof import("cesium");

type Props = {
  incidents: IncidentFeature[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onHover: (label: string | null, point?: { x: number; y: number }) => void;
  onReady: () => void;
  onError?: (message: string) => void;
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isRecent(date: string): boolean {
  const then = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(then)) return false;
  return Date.now() - then < 1000 * 60 * 60 * 24 * 180;
}

function cesiumBaseUrl(): string {
  const version = process.env.NEXT_PUBLIC_CESIUM_VERSION || "1.148.1";
  return `/cesium/${version}/`;
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl") || canvas.getContext("experimental-webgl"));
  } catch {
    return false;
  }
}

class GlobeErrorBoundary extends Component<
  { children: ReactNode; onError: (message: string) => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void info;
    this.props.onError(error.message || "The 3D globe could not start.");
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

function CesiumGlobeInner({ incidents, selectedId, onSelect, onHover, onReady, onError }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<InstanceType<CesiumModule["Viewer"]> | null>(null);
  const cesiumRef = useRef<CesiumModule | null>(null);
  const sourceRef = useRef<InstanceType<CesiumModule["CustomDataSource"]> | null>(null);
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onHoverRef.current = onHover;
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  }, [onSelect, onHover, onReady, onError]);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    async function start() {
      try {
        if (!webglAvailable()) {
          throw new Error("WebGL is unavailable");
        }
        (window as Window & { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL = cesiumBaseUrl();
        const Cesium = await import("cesium");
        await import("cesium/Build/Cesium/Widgets/widgets.css");
        if (cancelled || !containerRef.current) return;

        Cesium.Ion.defaultAccessToken = "";

        const viewer = new Cesium.Viewer(containerRef.current, {
          animation: false,
          timeline: false,
          geocoder: false,
          homeButton: false,
          sceneModePicker: false,
          baseLayerPicker: false,
          navigationHelpButton: false,
          fullscreenButton: false,
          infoBox: false,
          selectionIndicator: false,
          requestRenderMode: true,
          maximumRenderTimeChange: Infinity,
          baseLayer: Cesium.ImageryLayer.fromProviderAsync(
            Cesium.TileMapServiceImageryProvider.fromUrl("/globe/dark-earth/"),
          ),
        });

        viewer.scene.globe.enableLighting = false;
        viewer.scene.backgroundColor = Cesium.Color.fromCssColorString("#07080A");
        viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString("#080A0E");
        viewer.scene.globe.showGroundAtmosphere = false;
        viewer.scene.fog.enabled = false;
        if (viewer.scene.skyAtmosphere) {
          viewer.scene.skyAtmosphere.show = true;
          viewer.scene.skyAtmosphere.hueShift = 0.55;
          viewer.scene.skyAtmosphere.saturationShift = 0.2;
          viewer.scene.skyAtmosphere.brightnessShift = -0.35;
        }
        viewer.scene.globe.show = true;
        viewer.imageryLayers.addImageryProvider(
          new Cesium.GridImageryProvider({
            color: Cesium.Color.fromCssColorString("rgba(183, 189, 199, 0.12)"),
            glowColor: Cesium.Color.TRANSPARENT,
            glowWidth: 0,
            backgroundColor: Cesium.Color.TRANSPARENT,
            cells: 8,
          }),
        );
        viewer.cesiumWidget.creditContainer.setAttribute("aria-hidden", "true");
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(-20, 18, 16_500_000),
        });
        viewer.scene.screenSpaceCameraController.enableCollisionDetection = false;
        viewer.canvas.style.touchAction = "none";

        const dataSource = new Cesium.CustomDataSource("incidents");
        dataSource.clustering.enabled = true;
        dataSource.clustering.pixelRange = 48;
        dataSource.clustering.minimumClusterSize = 2;
        dataSource.clustering.clusterEvent.addEventListener((clusteredEntities, cluster) => {
          cluster.label.show = false;
          cluster.billboard.show = true;
          cluster.billboard.id = cluster.label.id;
          cluster.billboard.image = clusterDataUrl(clusteredEntities.length);
          cluster.billboard.verticalOrigin = Cesium.VerticalOrigin.CENTER;
          cluster.billboard.disableDepthTestDistance = Number.POSITIVE_INFINITY;
        });

        await viewer.dataSources.add(dataSource);
        if (cancelled) {
          viewer.destroy();
          return;
        }

        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction(
          (movement: { position: InstanceType<CesiumModule["Cartesian2"]> }) => {
            const picked = viewer.scene.pick(movement.position);
            if (!Cesium.defined(picked)) {
              onSelectRef.current(null);
              return;
            }
            const id = picked.id;
            if (Array.isArray(id)) {
              const entities = id.filter(
                (item: unknown): item is InstanceType<CesiumModule["Entity"]> =>
                  item instanceof Cesium.Entity,
              );
              if (entities.length > 1) {
                const positions = entities
                  .map((entity) => entity.position?.getValue(viewer.clock.currentTime))
                  .filter((value): value is NonNullable<typeof value> => Boolean(value));
                if (positions.length > 0) {
                  const sphere = Cesium.BoundingSphere.fromPoints(positions);
                  viewer.camera.flyToBoundingSphere(sphere, {
                    duration: prefersReducedMotion() ? 0 : 0.8,
                  });
                }
                return;
              }
            }
            if (
              id instanceof Cesium.Entity &&
              typeof id.id === "string" &&
              id.id.startsWith("inc_")
            ) {
              onSelectRef.current(id.id);
            }
          },
          Cesium.ScreenSpaceEventType.LEFT_CLICK,
        );

        handler.setInputAction(
          (movement: { endPosition: InstanceType<CesiumModule["Cartesian2"]> }) => {
            const picked = viewer.scene.pick(movement.endPosition);
            const id = picked?.id;
            if (id instanceof Cesium.Entity && typeof id.name === "string") {
              onHoverRef.current(id.name, { x: movement.endPosition.x, y: movement.endPosition.y });
              return;
            }
            onHoverRef.current(null);
          },
          Cesium.ScreenSpaceEventType.MOUSE_MOVE,
        );

        viewerRef.current = viewer;
        cesiumRef.current = Cesium;
        sourceRef.current = dataSource;
        setReady(true);
        onReadyRef.current();
        viewer.resize();
        viewer.scene.requestRender();
      } catch (error) {
        if (cancelled) return;
        const message =
          error instanceof Error && /webgl/i.test(error.message)
            ? "This browser could not start the 3D globe because WebGL is unavailable."
            : "The 3D globe could not be loaded.";
        onErrorRef.current?.(message);
      }
    }

    void start();

    return () => {
      cancelled = true;
      viewerRef.current?.destroy();
      viewerRef.current = null;
      sourceRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const Cesium = cesiumRef.current;
    const viewer = viewerRef.current;
    const dataSource = sourceRef.current;
    if (!Cesium || !viewer || !dataSource) return;

    dataSource.entities.removeAll();
    for (const incident of incidents) {
      const [lon, lat] = incident.geometry.coordinates;
      dataSource.entities.add({
        id: incident.id,
        name: incident.properties.church_name,
        position: Cesium.Cartesian3.fromDegrees(lon, lat),
        billboard: {
          image: markerDataUrl(
            incident.properties.incident_type,
            incident.properties.location_precision,
            incident.properties.severity,
          ),
          verticalOrigin: Cesium.VerticalOrigin.CENTER,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          scale: incident.id === selectedId ? 1.18 : 1,
        },
      });
    }
    viewer.scene.requestRender();
  }, [incidents, selectedId, ready]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!ready || !viewer || !Cesium || prefersReducedMotion() || selectedId) return;

    let spinning = true;
    const stop = () => {
      spinning = false;
    };
    const canvas = viewer.scene.canvas;
    canvas.addEventListener("pointerdown", stop);
    canvas.addEventListener("wheel", stop, { passive: true });

    const onTick = () => {
      if (!spinning || viewer.isDestroyed()) return;
      viewer.camera.rotate(Cesium.Cartesian3.UNIT_Z, -0.00035);
      viewer.scene.requestRender();
    };
    viewer.clock.onTick.addEventListener(onTick);
    viewer.scene.requestRender();

    return () => {
      spinning = false;
      canvas.removeEventListener("pointerdown", stop);
      canvas.removeEventListener("wheel", stop);
      if (!viewer.isDestroyed()) viewer.clock.onTick.removeEventListener(onTick);
    };
  }, [ready, selectedId]);

  useEffect(() => {
    if (!ready || prefersReducedMotion()) return;
    const recent = incidents.filter((incident) => isRecent(incident.properties.incident_date));
    if (recent.length === 0) return;
    let frame = 0;
    let pulse = 0;
    const tick = () => {
      pulse = (pulse + 0.04) % 1;
      const dataSource = sourceRef.current;
      const viewer = viewerRef.current;
      if (dataSource && viewer) {
        for (const incident of recent) {
          const entity = dataSource.entities.getById(incident.id);
          if (!entity?.billboard) continue;
          entity.billboard.image = markerDataUrl(
            incident.properties.incident_type,
            incident.properties.location_precision,
            incident.properties.severity,
            pulse,
          ) as never;
        }
        viewer.scene.requestRender();
      }
      frame = window.setTimeout(tick, 180);
    };
    frame = window.setTimeout(tick, 180);
    return () => window.clearTimeout(frame);
  }, [incidents, ready]);

  useEffect(() => {
    const Cesium = cesiumRef.current;
    const viewer = viewerRef.current;
    if (!Cesium || !viewer || !selectedId) return;
    const incident = incidents.find((item) => item.id === selectedId);
    if (!incident) return;
    const [lon, lat] = incident.geometry.coordinates;
    const destination = Cesium.Cartesian3.fromDegrees(lon, lat, 1_800_000);
    if (prefersReducedMotion()) {
      viewer.camera.setView({ destination });
    } else {
      viewer.camera.flyTo({ destination, duration: 0.9 });
    }
    viewer.scene.requestRender();
  }, [selectedId, incidents, ready]);

  return (
    <div
      ref={containerRef}
      className={`cesium-host${ready ? " is-ready" : ""}`}
      role="application"
      aria-label="Interactive globe of published church damage incidents"
    />
  );
}

export function CesiumGlobe(props: Props) {
  return (
    <GlobeErrorBoundary onError={(message) => props.onError?.(message)}>
      <CesiumGlobeInner {...props} />
    </GlobeErrorBoundary>
  );
}
