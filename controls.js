import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// Movement constants
const SPEED = 0.06; 
const GRAVITY = 0.008; 
const JUMP_FORCE = 0.25;

export class PlayerControls {
  constructor(scene, room, options = {}) {
    this.scene = scene;
    this.room = room;
    this.camera = options.camera || new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.renderer = options.renderer;
    this.domElement = this.renderer ? this.renderer.domElement : document.body;
    
    // Player state
    this.velocity = new THREE.Vector3();
    this.canJump = true;
    this.keysPressed = new Set();
    this.isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    // Mobile control variables
    this.joystick = null;
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.touchSensitivity = 0.005;
    this.moveVector = { x: 0, z: 0 };
    this.jumpButtonPressed = false;
    this.moveForward = 0;
    this.moveRight = 0;
    
    // Initial player position
    const initialPos = options.initialPosition || {};
    this.playerX = initialPos.x || (Math.random() * 10) - 5;
    this.playerY = initialPos.y || 0.5;
    this.playerZ = initialPos.z || (Math.random() * 10) - 5;
    
    // Set initial camera position
    this.camera.position.set(this.playerX, this.playerY + 1.2, this.playerZ);
    
    // Initialize controls based on device
    this.initializeControls();
    
    // Setup event listeners
    this.setupEventListeners();
    
    // Add new properties for character and view mode
    this.character = options.character || null;
    this.thirdPersonView = false;
    this.thirdPersonCamera = new THREE.Object3D();
    this.thirdPersonDistance = 5;
    this.thirdPersonHeight = 2;
    this.lastPosition = new THREE.Vector3();
    this.moveDirection = new THREE.Vector3();
    this.characterDirection = new THREE.Vector3(0, 0, 1);
    this.clock = new THREE.Clock();
  }
  
  initializeControls() {
    if (this.isMobile) {
      this.initializeMobileControls();
    } else {
      this.initializeDesktopControls();
    }
  }
  
  initializeDesktopControls() {
    const domElement = this.renderer ? this.renderer.domElement : document.body;
    this.controls = new PointerLockControls(this.camera, domElement);
    
    // Increase sensitivity for Safari
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    if (isSafari) {
      this.controls.pointerSpeed = 2.0; // Double sensitivity for Safari
    }
    
    // Add instructions for desktop
    const instructionsDiv = document.createElement("div");
    instructionsDiv.className = "instructions";
    instructionsDiv.innerHTML = "Click to lock controls. <br>Use WASD to move, Space to jump.<br>Press 'V' to toggle view.";
    document.getElementById('game-container').appendChild(instructionsDiv);
    
    // Create third-person camera
    this.scene.add(this.thirdPersonCamera);
    this.thirdPersonCamera.position.set(0, this.thirdPersonHeight, this.thirdPersonDistance);
    this.thirdPersonCamera.lookAt(0, 0, 0);
    
    // Lock controls on click
    document.addEventListener('click', () => {
      if (!this.controls.isLocked) {
        this.controls.lock();
      }
    });
    
    // Listen for pointer lock changes
    this.controls.addEventListener('lock', () => {
      if (document.querySelector(".instructions")) {
        document.querySelector(".instructions").style.display = 'none';
      }
    });

    this.controls.addEventListener('unlock', () => {
      if (document.querySelector(".instructions")) {
        document.querySelector(".instructions").style.display = 'block';
      }
    });
  }
  
  initializeMobileControls() {
    // Setup camera position first with safe values
    this.camera.position.set(this.playerX, 1.7, this.playerZ);
    
    // Initialize OrbitControls for camera rotation
    this.orbitControls = new OrbitControls(this.camera, this.domElement);
    this.orbitControls.enableDamping = true;
    this.orbitControls.dampingFactor = 0.05;
    this.orbitControls.enableZoom = false;
    this.orbitControls.enablePan = false;
    this.orbitControls.rotateSpeed = 1.5; 
    // Remove polar angle constraints to allow full 360-degree rotation
    this.orbitControls.minPolarAngle = 0;
    this.orbitControls.maxPolarAngle = Math.PI;
    
    // Set the target in front of the camera to ensure valid orientation
    const lookDirection = new THREE.Vector3(0, 0, -1);
    lookDirection.applyQuaternion(this.camera.quaternion);
    this.orbitControls.target.set(
      this.playerX + lookDirection.x,
      1.7,
      this.playerZ + lookDirection.z
    );
    this.orbitControls.update(); // Important: update controls immediately
    
    // Add joystick container for mobile
    const joystickContainer = document.getElementById('joystick-container');
    if (!joystickContainer) {
      const newJoystickContainer = document.createElement('div');
      newJoystickContainer.id = 'joystick-container';
      document.body.appendChild(newJoystickContainer);
    }
    
    // Add jump button for mobile
    const jumpButton = document.getElementById('jump-button');
    if (!jumpButton) {
      const newJumpButton = document.createElement('div');
      newJumpButton.id = 'jump-button';
      newJumpButton.innerText = 'JUMP';
      document.body.appendChild(newJumpButton);
    }
    
    // Jump button event listeners
    document.getElementById('jump-button').addEventListener('touchstart', (event) => {
      this.jumpButtonPressed = true;
      if (this.canJump) {
        this.velocity.y = JUMP_FORCE;
        this.canJump = false;
      }
      event.preventDefault();
    });
    
    document.getElementById('jump-button').addEventListener('touchend', (event) => {
      this.jumpButtonPressed = false;
      event.preventDefault();
    });
    
    // Initialize joystick with improved behavior
    if (typeof nipplejs !== 'undefined') {
      this.joystick = nipplejs.create({
        zone: document.getElementById('joystick-container'),
        mode: 'static',
        position: { left: '50%', top: '50%' },
        color: 'rgba(255, 255, 255, 0.5)',
        size: 120
      });
      
      // Joystick move event with better movement handling
      this.joystick.on('move', (evt, data) => {
        const force = Math.min(data.force, 1); // Normalize force between 0 and 1
        const angle = data.angle.radian - Math.PI/2 + Math.PI; // Fix rotation angle
        
        // Calculate movement values using the joystick
        // Scale down by SPEED to match keyboard movement speed
        this.moveForward = -Math.cos(angle) * force * SPEED;
        this.moveRight = Math.sin(angle) * force * SPEED;
        
        console.log('Joystick move:', {
          force, 
          angle: data.angle.radian, 
          moveForward: this.moveForward, 
          moveRight: this.moveRight
        });
      });
      
      // Joystick end event
      this.joystick.on('end', () => {
        console.log('Joystick released');
        this.moveForward = 0;
        this.moveRight = 0;
      });
    } else {
      console.warn('nipplejs not available');
    }
  }
  
  setupEventListeners() {
    // Listen for key events (for desktop controls)
    document.addEventListener("keydown", (e) => {
      this.keysPressed.add(e.key.toLowerCase());
      
      // Handle jump with spacebar
      if (e.key === " " && this.canJump) {
        this.velocity.y = JUMP_FORCE;
        this.canJump = false;
      }
    });

    document.addEventListener("keyup", (e) => {
      this.keysPressed.delete(e.key.toLowerCase());
    });
    
    // Add view toggle key
    document.addEventListener("keydown", (e) => {
      if (e.key.toLowerCase() === "v") {
        this.toggleView();
      }
    });

    // Add view toggle button for mobile
    if (this.isMobile) {
      const viewToggleBtn = document.createElement('div');
      viewToggleBtn.id = 'view-toggle-btn';
      viewToggleBtn.innerText = '';
      document.body.appendChild(viewToggleBtn);
      
      viewToggleBtn.addEventListener('touchstart', (event) => {
        this.toggleView();
        event.preventDefault();
      });
    }
    
    // Handle window resize
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      if (this.renderer) {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      }
    });
  }
  
  toggleView() {
    this.thirdPersonView = !this.thirdPersonView;
    
    if (this.thirdPersonView) {
      // Switch to third person
      if (!this.isMobile && this.controls.isLocked) {
        this.controls.unlock();
      }
      
      // Store current position for thirdPersonCamera
      this.thirdPersonCamera.position.set(
        this.camera.position.x - this.characterDirection.x * this.thirdPersonDistance,
        this.camera.position.y + this.thirdPersonHeight - 1.2,
        this.camera.position.z - this.characterDirection.z * this.thirdPersonDistance
      );
      
      if (this.isMobile && this.orbitControls) {
        // Adjust orbit controls for third person
        this.orbitControls.minDistance = 2;
        this.orbitControls.maxDistance = 10;
        this.orbitControls.enableZoom = true;
      }
    } else {
      // Switch back to first person
      if (this.isMobile && this.orbitControls) {
        this.orbitControls.minDistance = 0;
        this.orbitControls.maxDistance = 0;
        this.orbitControls.enableZoom = false;
      }
    }
    
    console.log("View toggled to:", this.thirdPersonView ? "third person" : "first person");
  }
  
  processMovement() {
    const delta = this.clock.getDelta();
    
    if (!this.isMobile && !this.thirdPersonView && document.pointerLockElement !== this.domElement) return;
    
    console.log('processMovement mobile:', this.isMobile, 'moveForward:', this.moveForward, 'moveRight:', this.moveRight);
    
    // Get current position
    let x = this.camera.position.x;
    let y = this.camera.position.y - 1.2; // Adjust for eye height
    let z = this.camera.position.z;
    
    // Create movement vector based on key presses or joystick
    this.moveDirection.set(0, 0, 0);
    
    if (this.isMobile) {
      // Use improved joystick movement logic
      if (this.moveForward !== 0 || this.moveRight !== 0) {
        // Calculate forward direction based on camera orientation
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        forward.y = 0; // Keep movement on the xz plane
        forward.normalize();
        
        // Calculate right direction perpendicular to forward
        const right = new THREE.Vector3(-forward.z, 0, forward.x);
        
        console.log('Mobile movement vectors:', {
          cameraDirection: forward.toArray(),
          rightVector: right.toArray(),
          moveForward: this.moveForward,
          moveRight: this.moveRight
        });
        
        // Apply movement in camera-relative directions
        this.moveDirection.addScaledVector(forward, this.moveForward);
        this.moveDirection.addScaledVector(right, this.moveRight);
      }
    } else {
      // Keyboard controls for desktop
      // Forward/backward movement
      if (this.keysPressed.has("w") || this.keysPressed.has("arrowup")) {
        this.moveDirection.z = 1; 
      } else if (this.keysPressed.has("s") || this.keysPressed.has("arrowdown")) {
        this.moveDirection.z = -1; 
      }
      
      // Left/right movement
      if (this.keysPressed.has("a") || this.keysPressed.has("arrowleft")) {
        this.moveDirection.x = 1; 
      } else if (this.keysPressed.has("d") || this.keysPressed.has("arrowright")) {
        this.moveDirection.x = -1; 
      }
    }
    
    if (!this.isMobile && this.moveDirection.length() > 0) {
      this.moveDirection.normalize();
    }
    
    // Calculate camera-based movement vectors
    const cameraDirection = new THREE.Vector3();
    this.camera.getWorldDirection(cameraDirection);
    
    // Save character direction for model orientation
    if (cameraDirection.y < 0.9) { // Only update when not looking straight up/down
      this.characterDirection.set(cameraDirection.x, 0, cameraDirection.z).normalize();
    }
    
    const rightVector = new THREE.Vector3();
    rightVector.crossVectors(this.camera.up, cameraDirection).normalize();
    
    const movement = new THREE.Vector3();
    if (!this.isMobile) {
      // Desktop movement
      if (this.moveDirection.z !== 0) {
        movement.add(cameraDirection.clone().multiplyScalar(this.moveDirection.z));
      }
      if (this.moveDirection.x !== 0) {
        movement.add(rightVector.clone().multiplyScalar(this.moveDirection.x));
      }
      
      if (movement.length() > 0) {
        movement.normalize().multiplyScalar(SPEED);
      }
    } else {
      // Mobile movement: use the joystick values directly (which already incorporate SPEED)
      movement.copy(this.moveDirection);
    }
    
    // Apply gravity and vertical velocity
    this.velocity.y -= GRAVITY;
    
    // Calculate new positions
    let newX = x + movement.x;
    let newY = y + this.velocity.y;
    let newZ = z + movement.z;
    
    // Get all blocks and barriers from the scene
    const blockMeshes = this.scene.children.filter(child => 
      child.userData.isBlock || child.userData.isBarrier || 
      (child.type === "Group" && child.userData.isTree));
    
    // Define collision parameters
    const playerRadius = 0.3;
    const playerHeight = 1.8;
    
    let standingOnBlock = false;
    blockMeshes.forEach(block => {
      // Process tree groups separately
      if (block.type === "Group" && block.userData.isTree) {
        // Only check collision with the trunk which has collision
        block.children.forEach(part => {
          if (part.userData.isBarrier) {
            checkCollision.call(this, part);
          }
        });
      } else {
        checkCollision.call(this, block);
      }
    });
    
    function checkCollision(block) {
      // Get block dimensions from geometry
      const blockSize = new THREE.Vector3();
      if (block.geometry) {
        const boundingBox = new THREE.Box3().setFromObject(block);
        boundingBox.getSize(blockSize);
      } else {
        // Default size if geometry is not available
        blockSize.set(1, 1, 1);
      }

      const blockWidth = blockSize.x;
      const blockHeight = blockSize.y;
      const blockDepth = blockSize.z;
      
      // Allow jump from a block: improved block standing detection
      if (
        this.velocity.y <= 0 &&
        Math.abs(newX - block.position.x) < (blockWidth / 2 + playerRadius) &&
        Math.abs(newZ - block.position.z) < (blockDepth / 2 + playerRadius) &&
        Math.abs(y - (block.position.y + blockHeight / 2)) < 0.2 &&
        y >= block.position.y
      ) {
        standingOnBlock = true;
        newY = block.position.y + blockHeight / 2 + 0.01; // Place slightly above block
        this.velocity.y = 0;
        this.canJump = true;
      }
      // Horizontal collision detection with improved accuracy
      else if (
        Math.abs(newX - block.position.x) < (blockWidth / 2 + playerRadius) &&
        Math.abs(newZ - block.position.z) < (blockDepth / 2 + playerRadius) &&
        newY < block.position.y + blockHeight / 2 &&
        newY + playerHeight > block.position.y - blockHeight / 2
      ) {
        // Determine which side of the block was hit
        const xDist = Math.abs(this.camera.position.x - block.position.x);
        const zDist = Math.abs(this.camera.position.z - block.position.z);
        
        // Reset position based on which axis had greater movement
        if (xDist > zDist && Math.abs(movement.x) > 0) {
          newX = this.camera.position.x;
        } else if (Math.abs(movement.z) > 0) {
          newZ = this.camera.position.z;
        }
      }
    }
    
    // Ground check: keep the player on the ground unless jumping.
    if (newY <= 0.5 && !standingOnBlock) {
      newY = 0.5;
      this.velocity.y = 0;
      this.canJump = true;
    }
    
    // Update camera position; add eye offset of 1.2 above player center
    if (this.thirdPersonView) {
      // Only update character position, camera follows in update()
      if (this.character && this.character.model) {
        this.character.setPosition(new THREE.Vector3(newX, newY, newZ));
        
        // Only set rotation if we're actually moving
        if (movement.length() > 0.01) {
          const playerDirection = new THREE.Vector3(movement.x, 0, movement.z).normalize();
          this.character.setRotation(playerDirection);
        }
      }
    } else {
      this.camera.position.set(newX, newY + 1.2, newZ);
      
      if (this.character && this.character.model) {
        this.character.setPosition(new THREE.Vector3(newX, newY, newZ));
        this.character.setRotation(this.characterDirection);
      }
    }
    
    if (this.isMobile && this.orbitControls) {
      // Calculate full camera direction without constraining to the xz plane
      const cameraDirection = new THREE.Vector3();
      this.camera.getWorldDirection(cameraDirection);
      
      if (isNaN(cameraDirection.x) || isNaN(cameraDirection.y) || isNaN(cameraDirection.z)) {
        console.log('Invalid camera direction detected, resetting');
        cameraDirection.set(0, 0, -1);
      }
      
      cameraDirection.normalize();
      
      console.log('Mobile movement vectors:', {
        cameraPos: [newX, newY + 1.2, newZ],
        cameraDirection: cameraDirection.toArray(),
        target: [
          newX + cameraDirection.x,
          newY + 1.2 + cameraDirection.y,
          newZ + cameraDirection.z
        ]
      });
      
      this.orbitControls.target.set(
        newX + cameraDirection.x,
        newY + 1.2 + cameraDirection.y,
        newZ + cameraDirection.z
      );
    }
    
    if (this.isMobile && this.orbitControls) {
      console.log('OrbitControls state before update:', {
        enabled: this.orbitControls.enabled,
        enableDamping: this.orbitControls.enableDamping,
        dampingFactor: this.orbitControls.dampingFactor,
        enableRotate: this.orbitControls.enableRotate
      });
      this.orbitControls.update();
    }
    
    // Store velocity for animation purposes
    if (this.character) {
      this.character.update(delta, new THREE.Vector3(movement.x, 0, movement.z));
    }
  }
  
  update() {
    this.processMovement();
    
    // Update third-person camera if in third-person mode
    if (this.thirdPersonView && this.character && this.character.model) {
      const characterPosition = this.character.model.position.clone();
      
      if (!this.isMobile) {
        // Desktop third-person camera follows character with offset
        const idealOffset = new THREE.Vector3(
          -this.characterDirection.x * this.thirdPersonDistance,
          this.thirdPersonHeight,
          -this.characterDirection.z * this.thirdPersonDistance
        );
        
        // Apply offset to character position
        const targetPosition = characterPosition.clone().add(idealOffset);
        
        // Smoothly interpolate camera position
        this.camera.position.lerp(targetPosition, 0.1);
        
        // Make camera look at character
        const targetLookAt = characterPosition.clone();
        targetLookAt.y += 1.0; // Look at the character's head
        this.camera.lookAt(targetLookAt);
      } else {
        // Mobile uses OrbitControls around the character
        characterPosition.y += 1.0; // Target character's head
        this.orbitControls.target.copy(characterPosition);
        this.orbitControls.update();
      }
    }
  }
  
  getCamera() {
    return this.camera;
  }
}