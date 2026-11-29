import {
    useState,
    useEffect,
    useRef,
    type PointerEvent as ReactPointerEvent
} from "react";

import {
    motion,
    AnimatePresence,
    MotionConfig,
    useReducedMotion
} from "motion/react";

import {
    Minus,
    Maximize2,
    Minimize2,
    X,
    LayoutGrid,
    ArrowUpRight,
    Command as CommandIcon
} from "lucide-react";

import * as Dialog from "@radix-ui/react-dialog";

import {Command} from "cmdk";

import IntelligenceHub, {
    modules
} from "./IntelligenceHub";

import NativeWorkspace from "../workspaces/NativeWorkspace";
import Detect from "../workspaces/Detect";

import type {Page} from "../store/workspace";

import "./../styles/desktop.css";

interface WorkspaceWindow {

    id: Page;

    x: number;
    y: number;

    width: number;
    height: number;

    z: number;

    minimized: boolean;
    maximized: boolean;
}

type Gesture = {
    id: Page;
    type: "move" | "resize";
    startX: number;
    startY: number;
    window: WorkspaceWindow;
};

function bounds() {

    return {
        width: window.innerWidth,
        height: window.innerHeight
    };
}

function clamp(
    value:number,
    min:number,
    max:number
){

    return Math.min(
        Math.max(min,max),
        Math.max(min,value)
    );
}

function normalize(w:WorkspaceWindow){

    const screen=bounds();

    const width=clamp(
        w.width,
        Math.min(440,screen.width-20),
        screen.width-20
    );

    const height=clamp(
        w.height,
        Math.min(300,screen.height-90),
        screen.height-90
    );

    return {
        ...w,

        width,
        height,

        x:clamp(
            w.x,
            10,
            screen.width-width-10
        ),

        y:clamp(
            w.y,
            10,
            screen.height-height-70
        )
    };
}

export default function SpatialDesktop(){

    const reduced=useReducedMotion()??false;

    const [windows,setWindows]=
        useState<WorkspaceWindow[]>([]);

    const [palette,setPalette]=useState(false);

    const [active,setActive]=
        useState<Page|null>(null);

    const zIndex=useRef(30);

    const gesture=useRef<Gesture|null>(null);

    const [mobile,setMobile]=useState(
        window.innerWidth<750
    );

    function open(id:Page){

        const z=++zIndex.current;

        setActive(id);
        setPalette(false);

        setWindows(previous=>{

            if(previous.some(w=>w.id===id)){

                return previous.map(w=>
                    w.id===id
                        ?{
                            ...w,
                            minimized:false,
                            z
                        }
                        :w
                );
            }

            const screen=bounds();

            return [
                ...previous,

                normalize({
                    id,

                    x:75+previous.length*26,
                    y:45+previous.length*20,

                    width:Math.min(
                        1120,
                        screen.width*.78
                    ),

                    height:Math.min(
                        780,
                        screen.height*.79
                    ),

                    z,

                    minimized:false,
                    maximized:false
                })
            ];
        });
    }

    function focus(id:Page){

        setActive(id);

        const z=++zIndex.current;

        setWindows(previous=>
            previous.map(w=>
                w.id===id
                    ?{...w,z}
                    :w
            )
        );
    }

    function minimize(id:Page){

        setWindows(previous=>
            previous.map(w=>
                w.id===id
                    ?{...w,minimized:true}
                    :w
            )
        );

        setActive(previous=>
            previous===id?null:previous
        );
    }

    function close(id:Page){

        setWindows(previous=>
            previous.filter(w=>w.id!==id)
        );

        setActive(previous=>
            previous===id?null:previous
        );
    }

    function maximize(id:Page){

        focus(id);

        setWindows(previous=>
            previous.map(w=>
                w.id===id
                    ?{
                        ...w,
                        maximized:!w.maximized
                    }
                    :w
            )
        );
    }

    function showHome(){

        setWindows(previous=>
            previous.map(w=>({
                ...w,minimized:true
            }))
        );

        setActive(null);
        window.scrollTo(0,0);
    }

    function arrange(){

        const screen=bounds();

        setWindows(previous=>{

            const visible=previous.filter(
                w=>!w.minimized
            );

            const columns=
                screen.width<1050
                    ?1
                    :Math.min(2,visible.length);

            const rows=Math.ceil(
                visible.length/Math.max(1,columns)
            );

            return previous.map(w=>{

                if(w.minimized)return w;

                const i=visible.findIndex(
                    item=>item.id===w.id
                );

                const width=
                    (screen.width-30)/Math.max(1,columns);

                const height=
                    (screen.height-100)/Math.max(1,rows);

                return normalize({
                    ...w,
                    maximized:false,
                    x:10+(i%columns)*width,
                    y:10+Math.floor(i/columns)*height,
                    width:width-10,
                    height:height-10
                });
            });
        });
    }

    function beginGesture(
        event:ReactPointerEvent<HTMLElement>,
        w:WorkspaceWindow,
        type:"move"|"resize"
    ){

        if(
            w.maximized
            ||mobile
            ||event.button!==0
        )return;

        if(
            (event.target as HTMLElement)
                .closest("button")
        )return;

        event.preventDefault();

        focus(w.id);

        event.currentTarget.setPointerCapture(
            event.pointerId
        );

        gesture.current={
            id:w.id,
            type,
            startX:event.clientX,
            startY:event.clientY,
            window:{...w}
        };
    }

    function moveGesture(
        event:ReactPointerEvent<HTMLElement>
    ){

        const g=gesture.current;

        if(!g)return;

        const dx=event.clientX-g.startX;
        const dy=event.clientY-g.startY;

        setWindows(previous=>
            previous.map(w=>{

                if(w.id!==g.id)return w;

                if(g.type==="move"){

                    return normalize({
                        ...w,
                        x:g.window.x+dx,
                        y:g.window.y+dy
                    });
                }

                return normalize({
                    ...w,
                    width:g.window.width+dx,
                    height:g.window.height+dy
                });
            })
        );
    }

    function endGesture(){

        gesture.current=null;
    }

    useEffect(()=>{

        const resize=()=>{

            setMobile(window.innerWidth<750);

            setWindows(previous=>
                previous.map(normalize)
            );
        };

        window.addEventListener("resize",resize);

        return ()=>window.removeEventListener(
            "resize",resize
        );

    },[]);

    useEffect(()=>{

        function handleKey(event:KeyboardEvent){

            if(
                (event.ctrlKey||event.metaKey)
                &&event.key.toLowerCase()==="k"
            ){

                event.preventDefault();
                setPalette(value=>!value);

                return;
            }

            if(event.key==="Escape"&&!palette){

                const target=
                    event.target as HTMLElement|null;

                if(target?.matches(
                    "input,textarea,select,[contenteditable=true]"
                ))return;

                if(active){

                    setWindows(previous=>
                        previous.map(w=>
                            w.id===active
                                ?{...w,minimized:true}
                                :w
                        )
                    );

                    setActive(null);
                }
            }
        }

        window.addEventListener(
            "keydown",handleKey
        );

        return ()=>window.removeEventListener(
            "keydown",handleKey
        );

    },[active,palette]);

    return (

        <MotionConfig reducedMotion="user">

            <div className="spatial-desktop">

                <IntelligenceHub
                    onSelect={open}
                    onPalette={()=>setPalette(true)}
                />

                <AnimatePresence>

                    {windows.map(w=>{

                        const item=modules.find(
                            item=>item.name===w.id
                        );

                        const Icon=item?.icon??LayoutGrid;

                        const full=w.maximized||mobile;

                        const hidden=
                            w.minimized
                            ||(
                                mobile
                                &&active!==w.id
                            );

                        return (

                            <motion.section

                                key={w.id}

                                className={
                                    "desktop-window "
                                    +(active===w.id
                                        ?"focused":"")
                                }

                                aria-label={
                                    item?.title
                                    +" workspace"
                                }

                                initial={{
                                    opacity:0,
                                    scale:reduced?1:.96
                                }}

                                animate={{
                                    opacity:hidden?0:1,
                                    scale:hidden
                                        ?(reduced?1:.98)
                                        :1
                                }}

                                exit={{
                                    opacity:0,
                                    scale:reduced?1:.96
                                }}

                                transition={{
                                    duration:reduced?0:.22
                                }}

                                style={{
                                    left:full?10:w.x,
                                    top:full?10:w.y,

                                    width:full
                                        ?"calc(100vw - 20px)"
                                        :w.width,

                                    height:full
                                        ?"calc(100dvh - 90px)"
                                        :w.height,

                                    zIndex:w.z,

                                    visibility:hidden
                                        ?"hidden"
                                        :"visible",

                                    pointerEvents:hidden
                                        ?"none"
                                        :"auto"
                                }}

                                onPointerDown={()=>
                                    focus(w.id)
                                }
                            >

                                <header

                                    className="desktop-titlebar"

                                    onPointerDown={e=>
                                        beginGesture(e,w,"move")
                                    }

                                    onPointerMove={moveGesture}

                                    onPointerUp={endGesture}

                                    onPointerCancel={endGesture}

                                    onLostPointerCapture={
                                        endGesture
                                    }

                                    onDoubleClick={event=>{

                                        if(
                                            !(event.target as HTMLElement)
                                                .closest("button")
                                        ){
                                            maximize(w.id);
                                        }
                                    }}
                                >

                                    <div className="desktop-window-title">

                                        <Icon
                                            size={16}
                                            strokeWidth={1.4}
                                        />

                                        <strong>
                                            {item?.title??w.id}
                                        </strong>

                                        <span>{w.id}</span>

                                    </div>

                                    <div className="desktop-window-actions">

                                        <button
                                            aria-label={
                                                `Minimize ${w.id}`
                                            }

                                            onClick={()=>
                                                minimize(w.id)
                                            }
                                        >
                                            <Minus size={16}/>
                                        </button>

                                        {!mobile&&

                                            <button
                                                aria-label={
                                                    w.maximized
                                                        ?`Restore ${w.id}`
                                                        :`Maximize ${w.id}`
                                                }

                                                onClick={()=>
                                                    maximize(w.id)
                                                }
                                            >

                                                {w.maximized
                                                    ?<Minimize2 size={14}/>
                                                    :<Maximize2 size={14}/>}

                                            </button>
                                        }

                                        <button
                                            aria-label={
                                                `Close ${w.id}`
                                            }

                                            onClick={()=>
                                                close(w.id)
                                            }
                                        >
                                            <X size={16}/>
                                        </button>

                                    </div>

                                </header>

                                <div className="desktop-window-content">

                                    {w.id==="DETECT"
                                        ?<Detect/>
                                        :<NativeWorkspace page={w.id}/>}

                                </div>

                                {!full&&

                                    <div

                                        className="desktop-resize"

                                        onPointerDown={e=>
                                            beginGesture(e,w,"resize")
                                        }

                                        onPointerMove={moveGesture}

                                        onPointerUp={endGesture}

                                        onPointerCancel={endGesture}

                                        onLostPointerCapture={
                                            endGesture
                                        }

                                        title="Drag to resize"
                                    />

                                }

                            </motion.section>
                        );
                    })}

                </AnimatePresence>

                <motion.nav

                    className="desktop-dock"

                    aria-label="Workspace dock"

                    initial={{
                        opacity:0,
                        y:reduced?0:15
                    }}

                    animate={{
                        opacity:1,
                        y:0
                    }}
                >

                    <button
                        className="dock-home"
                        aria-label="Show landing page"
                        title="Show landing page"
                        onClick={showHome}
                    >

                        <LayoutGrid
                            size={20}
                            strokeWidth={1.4}
                        />

                    </button>

                    <i className="dock-divider"/>

                    {modules.map(item=>{

                        const Icon=item.icon;

                        const current=windows.find(
                            w=>w.id===item.name
                        );

                        return (

                            <motion.button

                                key={item.name}

                                title={item.title}

                                aria-label={
                                    `Open ${item.title}`
                                }

                                className={
                                    "dock-item "
                                    +(current?"running ":"")
                                    +(active===item.name
                                        ?"current":"")
                                }

                                whileHover={{
                                    y:reduced?0:-4,
                                    scale:reduced?1:1.1
                                }}

                                whileTap={{
                                    scale:reduced?1:.92
                                }}

                                onClick={()=>
                                    open(item.name)
                                }
                            >

                                <Icon
                                    size={21}
                                    strokeWidth={1.3}
                                />

                                <span>{item.title}</span>

                            </motion.button>
                        );
                    })}

                    <i className="dock-divider"/>

                    <button
                        aria-label="Arrange workspaces"
                        title="Arrange workspaces"
                        onClick={arrange}
                        disabled={!windows.some(
                            w=>!w.minimized
                        )}
                    >
                        <LayoutGrid
                            size={19}
                            strokeWidth={1.3}
                        />
                    </button>

                    <button
                        aria-label="Open command palette"
                        title="Command palette"
                        onClick={()=>setPalette(true)}
                    >
                        <CommandIcon
                            size={19}
                            strokeWidth={1.4}
                        />
                    </button>

                </motion.nav>

                <Dialog.Root
                    open={palette}
                    onOpenChange={setPalette}
                >

                    <Dialog.Portal>

                        <Dialog.Overlay
                            className="dialog-overlay desktop-overlay"
                        />

                        <Dialog.Content
                            className="command-dialog desktop-command-dialog"
                        >

                            <Dialog.Title className="micro">
                                NOXIS / COMMAND
                            </Dialog.Title>

                            <Dialog.Description className="sr-only">
                                Open intelligence modules.
                            </Dialog.Description>

                            <Dialog.Close
                                className="dialog-close"
                                aria-label="Close palette"
                            >
                                <X size={16}/>
                            </Dialog.Close>

                            <Command>

                                <Command.Input
                                    placeholder="Navigate intelligence..."
                                />

                                <Command.List>

                                    <Command.Empty>
                                        No matching module.
                                    </Command.Empty>

                                    <Command.Item
                                        value="Home landing page"
                                        onSelect={()=>{

                                            showHome();

                                            setPalette(false);
                                        }}
                                    >

                                        <LayoutGrid size={17}/>

                                        <span>Landing page</span>

                                    </Command.Item>

                                    {modules.map(item=>

                                        <Command.Item
                                            key={item.name}
                                            value={
                                                item.name
                                                +" "
                                                +item.title
                                            }

                                            onSelect={()=>
                                                open(item.name)
                                            }
                                        >

                                            <item.icon size={17}/>

                                            <span>{item.title}</span>

                                            <ArrowUpRight size={14}/>

                                        </Command.Item>
                                    )}

                                </Command.List>

                            </Command>

                        </Dialog.Content>

                    </Dialog.Portal>

                </Dialog.Root>

            </div>

        </MotionConfig>
    );
}
