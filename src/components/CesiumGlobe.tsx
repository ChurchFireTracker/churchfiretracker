"use client";

import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { fanSpacingPx, groupByOverlap, nearestMarkerId, spiralOffset } from "@/lib/marker-layout";
import { markerDataUrl } from "@/lib/markers";
import type { IncidentFeature } from "@/lib/types";

type CesiumModule = typeof import("cesium");

type MarkerRecord = {
  id: string;
  name: string;
  lon: number;
  lat: number;
  incident: IncidentFeature;
  truePosition: InstanceType<CesiumModule["Cartesian3"]>;
  displayPosition: InstanceType<CesiumModule["Cartesian3"]>;
  billboard: InstanceType<CesiumModule["Billboard"]>;
};

type Props = {
  incidents: IncidentFeature[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onHover: (label: string | null, point?: { x: number; y: number }) => void;
  onReady: () => void;
  onError?: (message: string) => void;
};

const HIT_RADIUS_PX = 24;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  const collectionRef = useRef<InstanceType<CesiumModule["BillboardCollection"]> | null>(null);
  const markersRef = useRef<MarkerRecord[]>([]);
  const incidentsRef = useRef(incidents);
  const selectedIdRef = useRef(selectedId);
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    incidentsRef.current = incidents;
    selectedIdRef.current = selectedId;
    onSelectRef.current = onSelect;
    onHoverRef.current = onHover;
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  }, [incidents, selectedId, onSelect, onHover, onReady, onError]);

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
        const gridLayer = viewer.imageryLayers.addImageryProvider(
          new Cesium.GridImageryProvider({
            color: Cesium.Color.fromCssColorString("rgba(183, 189, 199, 0.12)"),
            glowColor: Cesium.Color.TRANSPARENT,
            glowWidth: 0,
            backgroundColor: Cesium.Color.TRANSPARENT,
            cells: 8,
          }),
        );

        let detailLayer: InstanceType<CesiumModule["ImageryLayer"]> | null = null;
        let labelLayer: InstanceType<CesiumModule["ImageryLayer"]> | null = null;
        try {
          const detailBase = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
            "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer",
            { enablePickFeatures: false },
          );
          const detailLabels = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
            "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer",
            { enablePickFeatures: false },
          );
          if (cancelled) {
            viewer.destroy();
            return;
          }
          detailLayer = viewer.imageryLayers.addImageryProvider(detailBase);
          labelLayer = viewer.imageryLayers.addImageryProvider(detailLabels);
          detailLayer.show = false;
          labelLayer.show = false;
        } catch {
          detailLayer = null;
          labelLayer = null;
        }

        const updateBasemap = () => {
          if (viewer.isDestroyed()) return;
          const height = viewer.camera.positionCartographic.height;
          const detailAlpha =
            height >= 9_000_000 ? 0 : height <= 3_500_000 ? 1 : (9_000_000 - height) / 5_500_000;
          const labelAlpha =
            height >= 2_200_000 ? 0 : height <= 700_000 ? 1 : (2_200_000 - height) / 1_500_000;
          if (detailLayer) {
            detailLayer.show = detailAlpha > 0.02;
            detailLayer.alpha = detailAlpha;
          }
          if (labelLayer) {
            labelLayer.show = labelAlpha > 0.02;
            labelLayer.alpha = labelAlpha;
          }
          gridLayer.alpha = 1 - detailAlpha * 0.85;
          viewer.scene.requestRender();
        };
        viewer.camera.changed.addEventListener(updateBasemap);
        viewer.camera.moveEnd.addEventListener(updateBasemap);
        updateBasemap();

        viewer.cesiumWidget.creditContainer.removeAttribute("aria-hidden");
        viewer.cesiumWidget.creditContainer.setAttribute(
          "aria-label",
          "Map data: Esri, HERE, Garmin, OpenStreetMap contributors, and the GIS user community",
        );
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(-20, 18, 16_500_000),
        });
        viewer.scene.screenSpaceCameraController.enableCollisionDetection = false;
        viewer.canvas.style.touchAction = "none";
        viewer.camera.percentageChanged = 0.01;

        const collection = viewer.scene.primitives.add(new Cesium.BillboardCollection());

        const layoutMarkers = () => {
          if (viewer.isDestroyed()) return;
          const cameraHeight = viewer.camera.positionCartographic.height;
          const spacing = fanSpacingPx(cameraHeight);
          const occluder = new Cesium.EllipsoidalOccluder(
            Cesium.Ellipsoid.WGS84,
            viewer.camera.positionWC,
          );
          const groups = groupByOverlap(
            markersRef.current.map((marker) => ({
              id: marker.id,
              lon: marker.lon,
              lat: marker.lat,
              marker,
            })),
          );

          for (const group of groups) {
            group.forEach((item, index) => {
              const marker = item.marker;
              const visible = occluder.isPointVisible(marker.truePosition);
              marker.billboard.show = visible;
              if (!visible) {
                marker.displayPosition = marker.truePosition;
                marker.billboard.position = marker.truePosition;
                return;
              }

              const offset = spiralOffset(index, group.length, spacing);
              if (offset.x === 0 && offset.y === 0) {
                marker.displayPosition = marker.truePosition;
                marker.billboard.position = marker.truePosition;
                return;
              }

              const windowPosition = Cesium.SceneTransforms.worldToWindowCoordinates(
                viewer.scene,
                marker.truePosition,
              );
              if (!windowPosition) {
                marker.displayPosition = marker.truePosition;
                marker.billboard.position = marker.truePosition;
                return;
              }

              const ray = viewer.camera.getPickRay(
                new Cesium.Cartesian2(windowPosition.x + offset.x, windowPosition.y + offset.y),
              );
              const picked = ray ? viewer.scene.globe.pick(ray, viewer.scene) : undefined;
              marker.displayPosition = picked ?? marker.truePosition;
              marker.billboard.position = marker.displayPosition;
            });
          }

          for (const marker of markersRef.current) {
            marker.billboard.scale = marker.id === selectedIdRef.current ? 1.22 : 1;
          }
          viewer.scene.requestRender();
        };

        const rebuildMarkers = () => {
          collection.removeAll();
          markersRef.current = incidentsRef.current.map((incident) => {
            const [lon, lat] = incident.geometry.coordinates;
            const truePosition = Cesium.Cartesian3.fromDegrees(lon, lat);
            const billboard = collection.add({
              id: incident.id,
              position: truePosition,
              image: markerDataUrl(
                incident.properties.incident_type,
                incident.properties.location_precision,
                incident.properties.severity,
              ),
              width: 28,
              height: 28,
              verticalOrigin: Cesium.VerticalOrigin.CENTER,
              disableDepthTestDistance: 0,
              scaleByDistance: new Cesium.NearFarScalar(8.0e5, 1.12, 1.8e7, 0.78),
              translucencyByDistance: new Cesium.NearFarScalar(8.0e5, 1, 2.2e7, 0.92),
              scale: incident.id === selectedIdRef.current ? 1.22 : 1,
            });
            return {
              id: incident.id,
              name: incident.properties.church_name,
              lon,
              lat,
              incident,
              truePosition,
              displayPosition: truePosition,
              billboard,
            };
          });
          layoutMarkers();
        };

        const screenMarkers = () =>
          markersRef.current.flatMap((marker) => {
            if (!marker.billboard.show) return [];
            const point = Cesium.SceneTransforms.worldToWindowCoordinates(
              viewer.scene,
              marker.displayPosition,
            );
            if (!point) return [];
            return [{ id: marker.id, x: point.x, y: point.y, visible: true }];
          });

        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction(
          (movement: { position: InstanceType<CesiumModule["Cartesian2"]> }) => {
            const id = nearestMarkerId(
              { x: movement.position.x, y: movement.position.y },
              screenMarkers(),
              HIT_RADIUS_PX,
            );
            onSelectRef.current(id);
          },
          Cesium.ScreenSpaceEventType.LEFT_CLICK,
        );

        handler.setInputAction(
          (movement: { endPosition: InstanceType<CesiumModule["Cartesian2"]> }) => {
            const id = nearestMarkerId(
              { x: movement.endPosition.x, y: movement.endPosition.y },
              screenMarkers(),
              HIT_RADIUS_PX,
            );
            const marker = markersRef.current.find((item) => item.id === id);
            if (marker) {
              onHoverRef.current(marker.name, {
                x: movement.endPosition.x,
                y: movement.endPosition.y,
              });
              return;
            }
            onHoverRef.current(null);
          },
          Cesium.ScreenSpaceEventType.MOUSE_MOVE,
        );

        viewer.camera.changed.addEventListener(layoutMarkers);
        viewer.camera.moveEnd.addEventListener(layoutMarkers);

        viewerRef.current = viewer;
        cesiumRef.current = Cesium;
        collectionRef.current = collection;
        (
          viewer as InstanceType<CesiumModule["Viewer"]> & { __rebuildMarkers?: () => void }
        ).__rebuildMarkers = rebuildMarkers;
        (
          viewer as InstanceType<CesiumModule["Viewer"]> & { __layoutMarkers?: () => void }
        ).__layoutMarkers = layoutMarkers;
        rebuildMarkers();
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
      collectionRef.current = null;
      markersRef.current = [];
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current as
      (InstanceType<CesiumModule["Viewer"]> & { __rebuildMarkers?: () => void }) | null;
    if (!ready || !viewer || viewer.isDestroyed()) return;
    viewer.__rebuildMarkers?.();
  }, [incidents, ready]);

  useEffect(() => {
    const viewer = viewerRef.current as
      (InstanceType<CesiumModule["Viewer"]> & { __layoutMarkers?: () => void }) | null;
    if (!ready || !viewer || viewer.isDestroyed()) return;
    viewer.__layoutMarkers?.();
  }, [selectedId, ready]);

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
    <div className={`cesium-host${ready ? " is-ready" : ""}`}>
      <div
        ref={containerRef}
        className="cesium-canvas"
        role="application"
        aria-label="Interactive globe of published church damage incidents"
      />
      {ready ? (
        <p className="map-credit">
          Map: Esri, HERE, Garmin, ©{" "}
          <a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">
            OpenStreetMap
          </a>{" "}
          contributors, and the GIS user community. Powered by Esri.
        </p>
      ) : null}
    </div>
  );
}

export function CesiumGlobe(props: Props) {
  return (
    <GlobeErrorBoundary onError={(message) => props.onError?.(message)}>
      <CesiumGlobeInner {...props} />
    </GlobeErrorBoundary>
  );
}
