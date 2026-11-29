import {
    useEffect,
    useMemo,
    useRef
} from "react";

import {
    Canvas,
    useFrame
} from "@react-three/fiber";

import {
    Environment,
    Lightformer
} from "@react-three/drei";

import * as THREE from "three";

const COUNT = 220;

function Fracture({
    reduced
}: {
    reduced: boolean;
}) {

    const mesh = useRef<THREE.InstancedMesh>(null);
    const core = useRef<THREE.Group>(null);

    const pointer = useRef({x: 0, y: 0});
    const target = useRef(0);
    const expansion = useRef(0);

    const dummy = useMemo(
        () => new THREE.Object3D(), []
    );

    const fragments = useMemo(() => {

        let seed = 1729;

        function random() {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        }

        return Array.from({length: COUNT}, (_, i) => {

            const y = (i / (COUNT - 1) - .5) * 3.4;
            const angle = i * 2.399963;
            const width = Math.max(
                .06,
                1 - Math.abs(y) / 1.7
            );

            return {
                y,
                angle,
                radius: width * (.4 + random() * .85),
                phase: random() * Math.PI * 2,
                speed: .8 + random() * 2,
                size: .06 + random() * .19,
                stretch: 1.4 + random() * 3.2
            };
        });

    }, []);

    useEffect(() => {

        function move(e: PointerEvent) {

            pointer.current = {
                x: e.clientX / window.innerWidth * 2 - 1,
                y: e.clientY / window.innerHeight * 2 - 1
            };

            target.current =
                e.target instanceof Element
                && e.target.closest(".sg-module")
                    ? 1
                    : 0;
        }

        function reset() {
            target.current = 0;
            pointer.current = {x: 0, y: 0};
        }

        window.addEventListener("pointermove", move);
        document.documentElement.addEventListener(
            "pointerleave", reset
        );

        return () => {
            window.removeEventListener("pointermove", move);
            document.documentElement.removeEventListener(
                "pointerleave", reset
            );
        };

    }, []);

    useFrame((state, delta) => {

        if (!mesh.current || !core.current) return;

        const t = reduced
            ? 0
            : state.clock.elapsedTime;

        const damping = 1 - Math.exp(-delta * 7);

        expansion.current = THREE.MathUtils.lerp(
            expansion.current,
            reduced ? 0 : target.current,
            damping
        );

        fragments.forEach((f, i) => {

            const wave =
                Math.sin(t * 3.4 + f.phase);

            const angle =
                f.angle + t * f.speed * .65;

            const radius =
                f.radius
                + wave * .12
                + expansion.current * .65;

            dummy.position.set(
                Math.cos(angle) * radius,
                f.y + Math.sin(t * 2.5 + f.phase) * .16,
                Math.sin(angle) * radius
            );

            dummy.rotation.set(
                t * f.speed + f.phase,
                angle + t * .8,
                t * 1.4 + f.phase
            );

            const pulse =
                1 + Math.sin(t * 3 + f.phase) * .18;

            dummy.scale.set(
                f.size * pulse,
                f.size * f.stretch,
                f.size * .65
            );

            dummy.updateMatrix();

            mesh.current!.setMatrixAt(i, dummy.matrix);
        });

        mesh.current.instanceMatrix.needsUpdate = true;

        core.current.rotation.y = t * .9
            + (reduced ? 0 : pointer.current.x * .45);

        core.current.rotation.x =
            Math.sin(t * .85) * .3
            + (reduced ? 0 : pointer.current.y * .22);

        core.current.rotation.z =
            Math.sin(t * .7) * .17;

    });

    return (
        <group ref={core}>

            <instancedMesh
                ref={mesh}
                args={[undefined, undefined, COUNT]}
                frustumCulled={false}
            >
                <octahedronGeometry args={[1, 0]}/>

                <meshPhysicalMaterial
                    color="#bcbcbc"
                    metalness={1}
                    roughness={.19}
                    clearcoat={.8}
                    clearcoatRoughness={.12}
                    envMapIntensity={2.2}
                    flatShading
                />

            </instancedMesh>

        </group>
    );
}

export default function Singularity({
    reduced = false
}: {
    reduced?: boolean;
}) {

    return (
        <div className="singularity-canvas">

            <Canvas
                camera={{
                    position: [0, 0, 6.1],
                    fov: 43
                }}
                dpr={[1, 1.5]}
                frameloop={reduced ? "demand" : "always"}
                gl={{
                    alpha: true,
                    antialias: true,
                    powerPreference: "high-performance"
                }}
                fallback={
                    <div className="fracture-fallback">
                        FRACTURE
                    </div>
                }
            >

                <ambientLight intensity={.6}/>

                <directionalLight
                    position={[3, 5, 4]}
                    intensity={3}
                />

                <Environment
                    resolution={128}
                    frames={1}
                >

                    <Lightformer
                        intensity={9}
                        position={[-3, 4, 4]}
                        scale={[2, 8, 1]}
                        target={[0, 0, 0]}
                    />

                    <Lightformer
                        intensity={6}
                        position={[4, 0, 2]}
                        scale={[1, 7, 1]}
                        target={[0, 0, 0]}
                    />

                    <Lightformer
                        intensity={4}
                        position={[0, -4, 2]}
                        scale={[6, 2, 1]}
                        target={[0, 0, 0]}
                    />

                </Environment>

                <Fracture reduced={reduced}/>

            </Canvas>

        </div>
    );
}
