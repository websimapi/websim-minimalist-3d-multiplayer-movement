import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export class Character {
  constructor() {
    this.model = null;
    this.mixer = null;
    this.animations = {
      idle: null,
      walk: null,
      run: null
    };
    this.currentAnimation = null;
    this.modelLoaded = false;
  }

  async load() {
    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.load(
        "https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/models/gltf/RobotExpressive/RobotExpressive.glb",
        (gltf) => {
          this.model = gltf.scene;
          this.model.scale.set(0.5, 0.5, 0.5);
          
          // Add shadow casting
          this.model.traverse((node) => {
            if (node.isMesh) {
              node.castShadow = true;
              node.receiveShadow = true;
            }
          });
          
          // Setup animations
          this.mixer = new THREE.AnimationMixer(this.model);
          
          // Store animations
          gltf.animations.forEach((clip) => {
            switch(clip.name) {
              case "Idle":
                this.animations.idle = clip;
                break;
              case "Walking":
                this.animations.walk = clip;
                break;
              case "Running":
                this.animations.run = clip;
                break;
            }
          });
          
          // Set default animation
          this.playAnimation('idle');
          this.modelLoaded = true;
          resolve(this.model);
        },
        undefined,
        reject
      );
    });
  }
  
  playAnimation(name, fadeTime = 0.5) {
    const animation = this.animations[name];
    if (animation) {
      if (this.currentAnimation) {
        this.currentAnimation.fadeOut(fadeTime);
      }
      this.currentAnimation = this.mixer.clipAction(animation);
      this.currentAnimation.reset().fadeIn(fadeTime).play();
    }
  }
  
  update(delta, velocity) {
    if (this.mixer) {
      this.mixer.update(delta);
    }
    
    if (this.modelLoaded) {
      // Choose animation based on velocity
      const speed = new THREE.Vector2(velocity.x, velocity.z).length();
      if (speed < 0.01) {
        this.playAnimation('idle');
      } else if (speed < 0.06) {
        this.playAnimation('walk');
      } else {
        this.playAnimation('run');
      }
    }
  }
  
  setPosition(position) {
    if (this.model) {
      this.model.position.copy(position);
    }
  }
  
  setRotation(direction) {
    if (this.model) {
      this.model.rotation.y = Math.atan2(direction.x, direction.z);
    }
  }
}