import { useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import Board from './Board';
import ParticleSystem from './ParticleSystem';

function CameraSetup() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, -5.6, 10);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

export default function GameCanvas() {
  return (
    <Canvas
      style={{
        width: '100%',
        height: '100%',
      }}
      gl={{ antialias: true, alpha: true }}
      camera={{ fov: 50, near: 0.1, far: 100 }}
    >
      <CameraSetup />

      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 12, 10]} intensity={0.7} />
      <pointLight position={[-4, 4, 6]} intensity={0.25} color="#a6ebff" />

      <ParticleSystem />

      <Board />
    </Canvas>
  );
}
