"use client";

import { useEffect, useRef, useState } from "react";
import { clusterDataUrl, markerDataUrl } from "@/lib/markers";
import type { IncidentFeature } from "@/lib/types";

type CesiumModule = typeof import("cesium");

type Props = {
  incidents: IncidentFeature[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function CesiumGlobe({ incidents, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<InstanceType<CesiumModule["Viewer"]> | null>(null);
  const cesiumRef = useRef<CesiumModule | null>(null);
  const sourceRef = useRef<InstanceType<CesiumModule["CustomDataSource"]> | null>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    async function start() {
      (window as Window & { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL = "/cesium/";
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
          Cesium.TileMapServiceImageryProvider.fromUrl(
            Cesium.buildModuleUrl("Assets/Textures/NaturalEarthII"),
          ),
        ),
      });

      viewer.scene.globe.enableLighting = false;
      viewer.cesiumWidget.creditContainer.setAttribute("aria-hidden", "true");
      viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(-20, 18, 16_000_000),
      });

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
      handler.setInputAction((movement: { position: InstanceType<CesiumModule["Cartesian2"]> }) => {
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
              if (prefersReducedMotion()) {
                viewer.camera.flyToBoundingSphere(sphere, { duration: 0 });
              } else {
                viewer.camera.flyToBoundingSphere(sphere, { duration: 0.8 });
              }
            }
            return;
          }
        }
        if (id instanceof Cesium.Entity && typeof id.id === "string" && id.id.startsWith("inc_")) {
          onSelectRef.current(id.id);
        }
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      viewerRef.current = viewer;
      cesiumRef.current = Cesium;
      sourceRef.current = dataSource;
      setReady(true);
      viewer.scene.requestRender();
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
        properties: {
          cause: incident.properties.cause,
        },
        billboard: {
          image: markerDataUrl(incident.properties.cause, incident.properties.location_precision),
          verticalOrigin: Cesium.VerticalOrigin.CENTER,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          scale: incident.id === selectedId ? 1.2 : 1,
        },
      });
    }
    viewer.scene.requestRender();
  }, [incidents, selectedId, ready]);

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
