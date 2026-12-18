import React, { useEffect, useMemo, useRef, useState } from 'react';
import Globe from 'react-globe.gl';
import * as THREE from 'three';
import { playPointChime, playSpaceWhoosh } from '../utils/soundEngine';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function isValidCoord(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (Number.isNaN(la) || Number.isNaN(ln)) return false;
  if (la === 0 && ln === 0) return false;
  return la >= -90 && la <= 90 && ln >= -180 && ln <= 180;
}

export default function GameGlobe({
  eventoActivo,
  puntosActivos = [],
  bengalas = [],
  heroFlare = null,
  impactLabel = null,
  impactRings = [],
  cameraTarget,
  spinBoost = false,
  onSelectEvento,
}) {
  const containerRef = useRef(null);
  const globeRef = useRef(null);
  const lastHoveredIdRef = useRef(null);
  const [size, setSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const globeMaterial = useMemo(() => {
    return new THREE.MeshPhongMaterial({
      bumpScale: 12,
      specular: new THREE.Color('#10b981'),
      shininess: 16,
    });
  }, []);

  // World constellation: ALL active festivities from Firestore as fine luminous points
  const validPoints = useMemo(() => {
    return puntosActivos.filter((p) => isValidCoord(p.lat, p.lng));
  }, [puntosActivos]);

  // High parabolic luminous flares filtering out any invalid or (0, 0) coordinates
  const arcosActivos = useMemo(() => {
    const secondary = bengalas
      .filter(
        (b) =>
          (!heroFlare || b.id !== heroFlare.id) &&
          isValidCoord(b.startLat, b.startLng) &&
          isValidCoord(b.endLat, b.endLng)
      )
      .slice(0, 15)
      .map((b) => ({
        startLat: Number(b.startLat),
        startLng: Number(b.startLng),
        endLat: Number(b.endLat),
        endLng: Number(b.endLng),
        color: heroFlare
          ? ['rgba(16,185,129,0.2)', 'rgba(232,121,249,0.16)']
          : b.esLegendaria
            ? ['#f59e0b', '#e879f9']
            : ['#10b981', '#e879f9', '#f59e0b'],
      }));

    if (
      heroFlare &&
      isValidCoord(heroFlare.startLat, heroFlare.startLng) &&
      isValidCoord(heroFlare.endLat, heroFlare.endLng)
    ) {
      secondary.push({
        startLat: Number(heroFlare.startLat),
        startLng: Number(heroFlare.startLng),
        endLat: Number(heroFlare.endLat),
        endLng: Number(heroFlare.endLng),
        color: ['#10b981', '#e879f9', '#f59e0b'],
      });
    }
    return secondary;
  }, [bengalas, heroFlare]);

  const labelsActivas = useMemo(() => {
    const labels = [];
    if (
      heroFlare &&
      isValidCoord(heroFlare.startLat, heroFlare.startLng) &&
      isValidCoord(heroFlare.endLat, heroFlare.endLng)
    ) {
      const midLat = (Number(heroFlare.startLat) + Number(heroFlare.endLat)) / 2;
      const midLng = (Number(heroFlare.startLng) + Number(heroFlare.endLng)) / 2;
      labels.push({
        lat: midLat,
        lng: midLng,
        text: `${heroFlare.alias} -> ${heroFlare.destinoFiesta}`,
      });
    }
    if (impactLabel && isValidCoord(impactLabel.lat, impactLabel.lng)) {
      labels.push({
        lat: Number(impactLabel.lat),
        lng: Number(impactLabel.lng),
        text: `${impactLabel.alias}: "${String(impactLabel.mensaje || '').slice(0, 48)}"`,
      });
    }
    return labels;
  }, [heroFlare, impactLabel]);

  const ringsCombined = useMemo(() => {
    const base = [];
    if (eventoActivo && isValidCoord(eventoActivo.lat, eventoActivo.lng) && impactRings.length === 0) {
      base.push({
        lat: Number(eventoActivo.lat),
        lng: Number(eventoActivo.lng),
      });
    }
    for (const r of impactRings) {
      if (isValidCoord(r.lat, r.lng)) {
        base.push({
          lat: Number(r.lat),
          lng: Number(r.lng),
        });
      }
    }
    return base;
  }, [eventoActivo, impactRings]);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setSize({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;

    const renderer = globe.renderer?.();
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    }

    const scene = globe.scene?.();
    if (scene && !scene.userData.pulseLightsConfigured) {
      const emeraldLight = new THREE.DirectionalLight('#10b981', 1.45);
      emeraldLight.position.set(180, 120, 140);
      scene.add(emeraldLight);

      const goldLight = new THREE.DirectionalLight('#f59e0b', 1.05);
      goldLight.position.set(-160, -70, 110);
      scene.add(goldLight);

      const ambient = new THREE.AmbientLight('#a7f3d0', 0.68);
      scene.add(ambient);

      scene.userData.pulseLightsConfigured = true;
    }

    const controls = globe.controls?.();
    if (controls) {
      controls.autoRotate = !prefersReducedMotion();
      controls.autoRotateSpeed = 0.35;
      controls.enablePan = false;
      controls.minDistance = 175;
      controls.maxDistance = 480;
    }

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const handleMotionChange = (e) => {
      const ctrl = globeRef.current?.controls?.();
      if (ctrl && e.matches) {
        ctrl.autoRotate = false;
      }
    };
    mq?.addEventListener?.('change', handleMotionChange);

    globe.pointOfView({ lat: -14.4455, lng: -72.0844, altitude: 2.0 }, 0);
    return () => mq?.removeEventListener?.('change', handleMotionChange);
  }, []);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    const controls = globe.controls?.();
    if (!controls) return;
    if (spinBoost && !prefersReducedMotion()) {
      controls.autoRotate = true;
      controls.autoRotateSpeed = 18;
    } else if (cameraTarget) {
      controls.autoRotate = Boolean(cameraTarget.autoRotate) && !prefersReducedMotion();
      controls.autoRotateSpeed = 0.35;
    } else {
      controls.autoRotate = !prefersReducedMotion();
      controls.autoRotateSpeed = 0.35;
    }
  }, [spinBoost, cameraTarget]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !cameraTarget) return;

    const controls = globe.controls?.();
    if (controls) {
      controls.autoRotate = Boolean(cameraTarget.autoRotate) && !prefersReducedMotion();
      controls.autoRotateSpeed = 0.35;
    }

    if (!prefersReducedMotion() && !cameraTarget.silent) {
      playSpaceWhoosh();
    }

    globe.pointOfView(
      {
        lat: Number(cameraTarget.lat),
        lng: Number(cameraTarget.lng),
        altitude: Math.max(0.9, Number(cameraTarget.altitude || 2.2)),
      },
      prefersReducedMotion() ? 0 : (cameraTarget.duration ?? 1600)
    );
  }, [cameraTarget]);

  return (
    <div
      ref={containerRef}
      id="globe-container"
      className="fixed inset-0 w-screen h-[100dvh] z-0 flex items-center justify-center overflow-hidden"
    >
      <Globe
        ref={globeRef}
        width={size.width}
        height={size.height}
        backgroundColor="rgba(0,0,0,0)"
        globeImageUrl="/textures/earth-green.webp"
        bumpImageUrl="/textures/earth-topology.webp"
        globeMaterial={globeMaterial}
        showAtmosphere={true}
        atmosphereColor="#10b981"
        atmosphereAltitude={0.22}
        arcsData={arcosActivos}
        arcColor={(d) => d.color}
        arcAltitudeAutoScale={0.45}
        arcStroke={1.3}
        arcDashLength={0.35}
        arcDashGap={1.2}
        arcDashAnimateTime={1500}
        pointsData={validPoints}
        pointLat={(d) => Number(d.lat)}
        pointLng={(d) => Number(d.lng)}
        pointColor={(d) =>
          d.categoria === 'Tradición & Cultura' || d.fijadaEnPortada ? '#f59e0b' : '#2dd4bf'
        }
        pointAltitude={0.015}
        pointRadius={0.16}
        pointLabel={(d) => {
          const safeTitle = escapeHtml(d.titulo);
          const safeSede = escapeHtml(d.distritoOSede);
          const safePais = d.pais ? ` · ${escapeHtml(d.pais)}` : '';
          const safePts = Number(d.energiaTotal || 0);
          return `<div style="background:rgba(11,40,32,0.94);border:1px solid rgba(242,247,244,0.14);border-radius:10px;padding:8px 12px;color:#f2f7f4;font-family:Inter,sans-serif;font-size:12px;line-height:1.4;">
            <span style="font-weight:500;color:#f2f7f4;">${safeTitle}</span><br/>
            <span style="color:#b6d1c6;font-size:11px;">${safeSede}${safePais} · ${safePts} pts</span>
          </div>`;
        }}
        onPointHover={(pt) => {
          if (pt && pt.id !== lastHoveredIdRef.current) {
            lastHoveredIdRef.current = pt.id;
            playPointChime(pt.lat);
          } else if (!pt) {
            lastHoveredIdRef.current = null;
          }
        }}
        onPointClick={(pt) => {
          if (pt) playPointChime(pt.lat);
          onSelectEvento?.(pt);
        }}
        labelsData={labelsActivas}
        labelLat={(d) => d.lat}
        labelLng={(d) => d.lng}
        labelText={(d) => d.text}
        labelSize={1.35}
        labelDotRadius={0.35}
        labelColor={() => '#fef08a'}
        labelAltitude={0.22}
        ringsData={ringsCombined}
        ringLat={(d) => d.lat}
        ringLng={(d) => d.lng}
        ringColor={() => '#f59e0b'}
        ringMaxRadius={7}
        ringPropagationSpeed={3}
        ringRepeatPeriod={850}
      />
    </div>
  );
}
