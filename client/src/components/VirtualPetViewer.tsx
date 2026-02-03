import { Suspense, useRef, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF, useAnimations, Environment, PresentationControls } from "@react-three/drei";
import * as THREE from "three";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function Model() {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF("/leminha_pet.glb");
  const { actions, mixer } = useAnimations(animations, group);

  useEffect(() => {
    if (actions && animations.length > 0) {
      const firstAction = Object.values(actions)[0];
      if (firstAction) {
        firstAction.reset().fadeIn(0.5).play();
      }
    }

    return () => {
      mixer?.stopAllAction();
    };
  }, [actions, animations, mixer]);

  useFrame((state, delta) => {
    mixer?.update(delta);
  });

  return (
    <group ref={group}>
      <primitive object={scene} scale={2} position={[0, -1, 0]} />
    </group>
  );
}

function LoadingFallback() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="hotpink" />
    </mesh>
  );
}

interface VirtualPetViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VirtualPetViewer({ open, onOpenChange }: VirtualPetViewerProps) {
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
              <circle cx="12" cy="8" r="5" />
              <path d="M3 21c0-4.4 3.6-8 8-8h2c4.4 0 8 3.6 8 8" />
              <circle cx="9" cy="7" r="1" fill="currentColor" />
              <circle cx="15" cy="7" r="1" fill="currentColor" />
            </svg>
            Virtual Pet - Leminha
          </DialogTitle>
        </DialogHeader>
        <div className="flex-1 rounded-lg overflow-hidden bg-gradient-to-b from-sky-200 to-green-200 dark:from-sky-900 dark:to-green-900">
          <Canvas
            camera={{ position: [0, 1, 5], fov: 50 }}
            style={{ width: "100%", height: "100%" }}
          >
            <ambientLight intensity={0.5} />
            <directionalLight position={[5, 5, 5]} intensity={1} castShadow />
            <pointLight position={[-5, 5, -5]} intensity={0.5} />
            <Suspense fallback={<LoadingFallback />}>
              <PresentationControls
                global
                rotation={[0, 0, 0]}
                polar={[-Math.PI / 4, Math.PI / 4]}
                azimuth={[-Math.PI / 4, Math.PI / 4]}
              >
                <Model />
              </PresentationControls>
              <Environment preset="sunset" />
            </Suspense>
            <OrbitControls
              enablePan={false}
              enableZoom={true}
              minDistance={3}
              maxDistance={10}
              target={[0, 0, 0]}
            />
          </Canvas>
        </div>
        <p className="text-sm text-muted-foreground text-center mt-2">
          Drag to rotate, scroll to zoom
        </p>
      </DialogContent>
    </Dialog>
  );
}

useGLTF.preload("/leminha_pet.glb");
