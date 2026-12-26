import * as THREE from 'three';
export const ground = road => new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2).translate(0, road.points[0].y - 0.3, 0), new THREE.MeshStandardMaterial({ color: '#4f8a3a' }));
