import { useRef, useEffect, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader, GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface VirtualPetViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VirtualPetViewer({ open, onOpenChange }: VirtualPetViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const sceneInitialized = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  const initScene = useCallback((container: HTMLDivElement) => {
    if (sceneInitialized.current) return;
    
    const width = container.clientWidth;
    const height = container.clientHeight;
    
    // Wait for container to have dimensions
    if (width === 0 || height === 0) {
      return;
    }
    
    sceneInitialized.current = true;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);

    // Camera
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(0, 1, 5);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 3;
    controls.maxDistance = 10;
    controls.target.set(0, 0, 0);
    controls.update();

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
    directionalLight.position.set(5, 5, 5);
    scene.add(directionalLight);

    const pointLight = new THREE.PointLight(0xffffff, 0.8);
    pointLight.position.set(-5, 5, -5);
    scene.add(pointLight);

    // Ground plane
    const groundGeometry = new THREE.PlaneGeometry(20, 20);
    const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x90EE90 });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1;
    scene.add(ground);

    let mixer: THREE.AnimationMixer | null = null;
    const clock = new THREE.Clock();

    // Load model
    const loader = new GLTFLoader();
    const modelUrl = "/leminha_pet.glb";
    console.log("Starting model load from:", modelUrl);
    loader.load(
      modelUrl,
      (gltf: GLTF) => {
        console.log("Model loaded successfully", gltf);
        
        // Compute bounding box to center and scale model
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        
        // Reset position
        gltf.scene.position.x += (gltf.scene.position.x - center.x);
        gltf.scene.position.y += (gltf.scene.position.y - center.y);
        gltf.scene.position.z += (gltf.scene.position.z - center.z);
        
        // Scale to fit
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 2 / maxDim;
        gltf.scene.scale.set(scale, scale, scale);
        
        scene.add(gltf.scene);

        if (gltf.animations && gltf.animations.length > 0) {
          console.log("Found animations:", gltf.animations.length);
          mixer = new THREE.AnimationMixer(gltf.scene);
          const action = mixer.clipAction(gltf.animations[0]);
          action.play();
        }

        setIsLoading(false);
      },
      (xhr) => {
        if (xhr.total > 0) {
          console.log(`Loading progress: ${(xhr.loaded / xhr.total * 100).toFixed(2)}%`);
        } else {
          console.log(`Loading progress: ${xhr.loaded} bytes`);
        }
      },
      (err: any) => {
        console.error("Error loading model:", err);
        setError(`Failed to load 3D model: ${err?.message || "Unknown error"}`);
        setIsLoading(false);
      }
    );

    // Animation loop
    let animationId: number;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      if (mixer) {
        mixer.update(delta);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Handle resize
    const handleResize = () => {
      const newWidth = container.clientWidth;
      const newHeight = container.clientHeight;
      if (newWidth > 0 && newHeight > 0) {
        camera.aspect = newWidth / newHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(newWidth, newHeight);
      }
    };
    
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    cleanupRef.current = () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(animationId);
      renderer.dispose();
      controls.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) {
      // Reset state when closing
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      sceneInitialized.current = false;
      setIsLoading(true);
      setError(null);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    // Use requestAnimationFrame to ensure container has dimensions after dialog renders
    const initWithDelay = () => {
      requestAnimationFrame(() => {
        if (container.clientWidth > 0 && container.clientHeight > 0) {
          initScene(container);
        } else {
          // Try again if still no dimensions
          setTimeout(initWithDelay, 50);
        }
      });
    };
    
    initWithDelay();

    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      sceneInitialized.current = false;
    };
  }, [open, initScene]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl h-[500px] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5"
            >
              <circle cx="12" cy="9" r="6" />
              <ellipse cx="12" cy="20" rx="8" ry="4" />
              <circle cx="10" cy="8" r="1" fill="currentColor" />
              <circle cx="14" cy="8" r="1" fill="currentColor" />
            </svg>
            Virtual Pet - Leminha
          </DialogTitle>
          <DialogDescription className="sr-only">
            Interactive 3D view of your virtual pet. Drag to rotate, scroll to zoom.
          </DialogDescription>
        </DialogHeader>
        <div 
          ref={containerRef}
          className="flex-1 rounded-lg overflow-hidden relative min-h-[300px]"
          data-testid="container-virtual-pet"
        >
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-sky-200 to-green-200 dark:from-sky-900 dark:to-green-900">
              <div className="text-center">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Loading pet...</p>
              </div>
            </div>
          )}
          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-destructive/10">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground text-center mt-2">
          Drag to rotate, scroll to zoom
        </p>
      </DialogContent>
    </Dialog>
  );
}
