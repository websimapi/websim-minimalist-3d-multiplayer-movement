import * as THREE from "three";
import { PlayerControls } from "./controls.js";
import { Character } from "./character.js";

// Simple seeded random number generator
class MathRandom {
  constructor(seed) {
    this.seed = seed;
  }
  
  random() {
    const x = Math.sin(this.seed++) * 10000;
    return x - Math.floor(x);
  }
}

async function main() {
  // Generate a random player name
  let playerName = `Player${Math.floor(Math.random() * 1000)}`;
  
  // Safe initial position values
  const playerX = (Math.random() * 10) - 5;
  const playerZ = (Math.random() * 10) - 5;

  // Setup Three.js scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87CEEB); // Light sky blue background
  
  // Create barriers and walls
  function createBarriers() {
    // Use a deterministic random number generator based on a fixed seed
    const barrierSeed = 12345; // Fixed seed for deterministic generation
    let rng = new MathRandom(barrierSeed);
    
    // Wall material
    const wallMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x888888,
      roughness: 0.7,
      metalness: 0.2
    });
    
    // Create some random barriers
    for (let i = 0; i < 15; i++) {
      const width = 1 + rng.random() * 3;
      const height = 1 + rng.random() * 3;
      const depth = 1 + rng.random() * 3;
      
      const wallGeometry = new THREE.BoxGeometry(width, height, depth);
      const wall = new THREE.Mesh(wallGeometry, wallMaterial);
      
      // Random position, but not too close to center
      const angle = rng.random() * Math.PI * 2;
      const distance = 5 + rng.random() * 15;
      wall.position.x = Math.cos(angle) * distance;
      wall.position.z = Math.sin(angle) * distance;
      wall.position.y = height / 2;
      
      wall.castShadow = true;
      wall.receiveShadow = true;
      wall.userData.isBarrier = true;
      
      scene.add(wall);
    }
    
    // Add some platform blocks at various heights
    for (let i = 0; i < 10; i++) {
      const platformGeo = new THREE.BoxGeometry(2, 0.5, 2);
      const platform = new THREE.Mesh(platformGeo, wallMaterial);
      
      const angle = rng.random() * Math.PI * 2;
      const distance = 5 + rng.random() * 15;
      platform.position.x = Math.cos(angle) * distance;
      platform.position.z = Math.sin(angle) * distance;
      platform.position.y = 1 + rng.random() * 3;
      
      platform.castShadow = true;
      platform.receiveShadow = true;
      platform.userData.isBlock = true;
      
      scene.add(platform);
    }
  }
  
  createBarriers();
  
  // Create tall trees
  function createTrees() {
    // Use a deterministic random number generator for consistent tree placement
    const treeSeed = 54321; // Different seed than barriers
    let rng = new MathRandom(treeSeed);
    
    // Tree trunk materials (varying browns)
    const trunkMaterials = [
      new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.9, metalness: 0.1 }),
      new THREE.MeshStandardMaterial({ color: 0x6B4423, roughness: 0.9, metalness: 0.1 }),
      new THREE.MeshStandardMaterial({ color: 0x5D4037, roughness: 0.8, metalness: 0.1 })
    ];
    
    // Tree leaves materials (varying greens)
    const leavesMaterials = [
      new THREE.MeshStandardMaterial({ color: 0x2E8B57, roughness: 0.8, metalness: 0.0 }),
      new THREE.MeshStandardMaterial({ color: 0x228B22, roughness: 0.8, metalness: 0.0 }),
      new THREE.MeshStandardMaterial({ color: 0x006400, roughness: 0.7, metalness: 0.0 })
    ];
    
    // Create different types of trees
    for (let i = 0; i < 20; i++) {
      // Select random materials
      const trunkMaterial = trunkMaterials[Math.floor(rng.random() * trunkMaterials.length)];
      const leavesMaterial = leavesMaterials[Math.floor(rng.random() * leavesMaterials.length)];
      
      // Create tree group
      const tree = new THREE.Group();
      
      // Create tree trunk
      const trunkHeight = 5 + rng.random() * 7;
      const trunkRadius = 0.3 + rng.random() * 0.3;
      const trunkGeometry = new THREE.CylinderGeometry(trunkRadius * 0.8, trunkRadius * 1.2, trunkHeight, 8);
      const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
      trunk.position.y = trunkHeight / 2;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      trunk.userData.isBarrier = true;
      tree.add(trunk);
      
      // Determine tree type (pine or broad-leaf)
      const isPine = rng.random() > 0.5;
      
      if (isPine) {
        // Pine tree (multiple cones stacked)
        const layers = 2 + Math.floor(rng.random() * 3);
        const baseRadius = trunkRadius * 6;
        const layerHeight = trunkHeight * 0.4;
        
        for (let j = 0; j < layers; j++) {
          const layerRadius = baseRadius * (1 - j * 0.2);
          const coneGeometry = new THREE.ConeGeometry(layerRadius, layerHeight, 8);
          const cone = new THREE.Mesh(coneGeometry, leavesMaterial);
          cone.position.y = trunkHeight * 0.5 + j * (layerHeight * 0.6);
          cone.castShadow = true;
          cone.receiveShadow = true;
          tree.add(cone);
        }
      } else {
        // Broad-leaf tree (ellipsoid or sphere)
        const leafShape = rng.random() > 0.5 ? 'ellipsoid' : 'sphere';
        const leavesRadius = trunkRadius * (4 + rng.random() * 2);
        
        if (leafShape === 'ellipsoid') {
          // Create ellipsoid using scaled sphere
          const leavesGeometry = new THREE.SphereGeometry(leavesRadius, 8, 8);
          const leaves = new THREE.Mesh(leavesGeometry, leavesMaterial);
          leaves.position.y = trunkHeight * 0.7;
          leaves.scale.set(1, 1.2 + rng.random() * 0.5, 1);
          leaves.castShadow = true;
          leaves.receiveShadow = true;
          tree.add(leaves);
        } else {
          // Create multiple spheres for a more natural canopy
          const sphereCount = 2 + Math.floor(rng.random() * 3);
          for (let j = 0; j < sphereCount; j++) {
            const sphereSize = leavesRadius * (0.7 + rng.random() * 0.5);
            const leavesGeometry = new THREE.SphereGeometry(sphereSize, 8, 8);
            const leaves = new THREE.Mesh(leavesGeometry, leavesMaterial);
            leaves.position.y = trunkHeight * 0.7;
            leaves.position.x = (rng.random() - 0.5) * trunkRadius * 2;
            leaves.position.z = (rng.random() - 0.5) * trunkRadius * 2;
            leaves.castShadow = true;
            leaves.receiveShadow = true;
            tree.add(leaves);
          }
        }
      }
      
      // Random position, avoiding center area and existing barriers
      const angle = rng.random() * Math.PI * 2;
      const distance = 10 + rng.random() * 20;
      tree.position.x = Math.cos(angle) * distance;
      tree.position.z = Math.sin(angle) * distance;
      
      // Add some random rotation and scale variation
      tree.rotation.y = rng.random() * Math.PI * 2;
      const treeScale = 0.8 + rng.random() * 0.5;
      tree.scale.set(treeScale, treeScale, treeScale);
      
      // Add custom property for collision detection
      tree.userData.isTree = true;
      
      scene.add(tree);
    }
  }
  createTrees();
  
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('game-container').appendChild(renderer.domElement);
  
  // Create character model
  const character = new Character();
  await character.load();
  scene.add(character.model);
  
  // Initialize player controls with character
  const playerControls = new PlayerControls(scene, null, {
    renderer: renderer,
    initialPosition: {
      x: playerX,
      y: 0.5,
      z: playerZ
    },
    character: character
  });
  const camera = playerControls.getCamera();
  
  // Ambient light
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambientLight);
  
  // Directional light (sun)
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  dirLight.shadow.camera.left = -25;
  dirLight.shadow.camera.right = 25;
  dirLight.shadow.camera.top = 25;
  dirLight.shadow.camera.bottom = -25;
  scene.add(dirLight);
  
  // Ground
  const groundGeometry = new THREE.PlaneGeometry(50, 50);
  const groundMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x55aa55,
    roughness: 0.8,
    metalness: 0.2
  });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2; // Rotate to horizontal
  ground.receiveShadow = true;
  scene.add(ground);

  // Grid helper for better spatial awareness
  const gridHelper = new THREE.GridHelper(50, 50);
  scene.add(gridHelper);

  // Animation loop with clock for timing
  const clock = new THREE.Clock();
  
  function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    playerControls.update();
    renderer.render(scene, camera);
  }

  animate();
}

main();