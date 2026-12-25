import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { Sky } from './Sky';
import { Ground } from './Ground';
import { Forest } from './Forest';
import { Lanterns } from './Lanterns';
import { Snow } from './Snow';
import { Atmosphere } from './Atmosphere';
import { ShootingStars } from './ShootingStars';

/** Các "núm vặn" 0..1 mà timeline GSAP điều khiển để dựng cảnh đêm Giáng sinh */
export interface WorldState {
  sky: number;
  stars: number;
  moon: number;
  snow: number;
  lanterns: number;
  forestLights: number;
  ambient: number;
  glints: number;
  fog: number;
  bokeh: number;
  /** ánh sáng ấm đi theo người xem (làm nổi đồ trang trí) */
  viewer: number;
}

const FULL: WorldState = {
  sky: 1,
  stars: 1,
  moon: 1,
  snow: 1,
  lanterns: 1,
  forestLights: 1,
  ambient: 1,
  glints: 1,
  fog: 1,
  bokeh: 1,
  viewer: 1,
};

export class World {
  readonly state: WorldState = {
    sky: 0,
    stars: 0,
    moon: 0,
    snow: 0,
    lanterns: 0,
    forestLights: 0,
    ambient: 0,
    glints: 0,
    fog: 0,
    bokeh: 0,
    viewer: 0,
  };
  readonly sky: Sky;
  readonly ground: Ground;
  readonly forest: Forest;
  readonly lanterns: Lanterns;
  readonly snow: Snow;
  readonly atmosphere: Atmosphere;
  readonly shootingStars: ShootingStars;
  readonly hemi: THREE.HemisphereLight;
  readonly moonLight: THREE.DirectionalLight;
  readonly viewerLight: THREE.PointLight;

  constructor(private engine: Engine) {
    const q = engine.quality;
    this.sky = new Sky(engine, q.counts.stars);
    this.ground = new Ground(engine, q.counts.groundGlints, q.tier === 'low' ? 110 : 170);
    this.forest = new Forest(engine, q.counts.forestTrees, q.counts.forestLights);
    this.lanterns = new Lanterns(engine);
    this.snow = new Snow(engine, q.counts.snow);
    this.atmosphere = new Atmosphere(engine, q.counts.fog, q.counts.bokeh);
    this.shootingStars = new ShootingStars(engine, engine.camera);

    this.hemi = new THREE.HemisphereLight('#4d6593', '#0c1626', 0);
    engine.scene.add(this.hemi);
    this.moonLight = new THREE.DirectionalLight('#c8d6ff', 0);
    this.moonLight.position.copy(this.sky.moonDir).multiplyScalar(80);
    engine.scene.add(this.moonLight, this.moonLight.target);
    this.viewerLight = new THREE.PointLight('#ffe0b5', 0, 0, 1.1);
    engine.scene.add(this.viewerLight);
    const onAspect = () => this.sky.setAspect(engine.camera.aspect, this.moonLight);
    onAspect();
    engine.onResize(onAspect);
  }

  setFull() {
    Object.assign(this.state, FULL);
  }

  setDark() {
    (Object.keys(this.state) as (keyof WorldState)[]).forEach((k) => (this.state[k] = 0));
  }

  update(dt: number, t: number) {
    const s = this.state;
    const cam = this.engine.camera;
    this.sky.setState(s.sky, s.stars, s.moon);
    this.sky.update(cam);
    this.snow.setOpacity(s.snow);
    this.snow.update(cam);
    this.lanterns.setReveal(s.lanterns);
    this.lanterns.update(t);
    this.forest.setLights(s.forestLights);
    this.ground.setGlints(s.glints);
    this.atmosphere.setFog(s.fog);
    this.atmosphere.setBokeh(s.bokeh);
    this.atmosphere.update(dt);
    this.shootingStars.update(dt);
    this.hemi.intensity = 1.45 * (0.12 + 0.88 * s.ambient);
    this.moonLight.intensity = 1.8 * s.moon;
    // gần cây thì dịu lại (bù cho độ suy giảm theo khoảng cách) để không cháy sáng mặt tuyết & đồ trang trí
    const d = Math.hypot(cam.position.x, cam.position.z);
    this.viewerLight.intensity = 9 * s.viewer * THREE.MathUtils.clamp(d / 12, 0.22, 1);
    this.viewerLight.position.set(cam.position.x, cam.position.y + 0.8, cam.position.z);
  }
}
