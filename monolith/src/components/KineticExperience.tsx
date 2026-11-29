import {
    useState,
    useEffect,
    useLayoutEffect,
    useRef
} from "react";

import {
    AnimatePresence,
    motion,
    MotionConfig,
    useReducedMotion
} from "motion/react";

import gsap from "gsap";

import {
    ArrowLeft,
    ArrowUpRight,
    Command as CommandIcon,
    X
} from "lucide-react";

import * as Dialog from "@radix-ui/react-dialog";

import {Command} from "cmdk";

import IntelligenceHub,{
    modules
} from "./IntelligenceHub";

import NativeWorkspace from "../workspaces/NativeWorkspace";

import Detect from "../workspaces/Detect";

import type {Page} from "../store/workspace";

import "../styles/kinetic.css";


function readPage():Page|null{

    const hash=window.location.hash
        .replace(/^#\/?/,"")
        .toUpperCase();

    return modules.some(m=>m.name===hash)
        ?hash as Page
        :null;
}


function Workspace({
    page,
    home,
    palette
}:{
    page:Page;
    home:()=>void;
    palette:()=>void;
}){

    const content=useRef<HTMLDivElement>(null);

    const reduced=useReducedMotion()??false;

    const item=modules.find(m=>m.name===page)!;

    const Icon=item.icon;

    useLayoutEffect(()=>{

        if(reduced||!content.current)return;

        const ctx=gsap.context(()=>{

            gsap.fromTo(
                content.current,
                {
                    y:22,
                    opacity:0
                },
                {
                    y:0,
                    opacity:1,
                    duration:.55,
                    ease:"power3.out",
                    clearProps:"transform,opacity"
                }
            );

        },content);

        return ()=>ctx.revert();

    },[page,reduced]);

    return <motion.section

        className="kinetic-workspace"

        initial={{
            opacity:0,
            scale:reduced?1:.985
        }}

        animate={{
            opacity:1,
            scale:1
        }}

        exit={{
            opacity:0,
            scale:reduced?1:1.015
        }}

        transition={{
            duration:reduced?0:.3,
            ease:[.22,1,.36,1]
        }}
    >

        <header className="kinetic-topbar">

            <button
                className="kinetic-home"
                onClick={home}
            >
                <ArrowLeft size={18} strokeWidth={1.4}/>
                <span>NOXIS<span className="kinetic-period">.</span></span>
            </button>

            <div className="kinetic-breadcrumb">

                <Icon size={17} strokeWidth={1.3}/>

                <span>{item.title}</span>

            </div>

            <button
                className="kinetic-command"
                onClick={palette}
                aria-label="Open command palette"
            >
                <CommandIcon size={17}/>
                <kbd>Ctrl K</kbd>
            </button>

        </header>

        <div className="kinetic-progress">
            <motion.div
                initial={{scaleX:0}}
                animate={{scaleX:1}}
                transition={{
                    duration:reduced?0:.6
                }}
            />
        </div>

        <main
            ref={content}
            className="kinetic-content"
        >

            {page==="DETECT"
                ?<Detect/>
                :<NativeWorkspace page={page}/>}

        </main>

        <footer className="kinetic-footer">

            <span>NOXIS / KINETIC</span>

            <button onClick={home}>
                Return to intelligence hub
                <ArrowUpRight size={13}/>
            </button>

        </footer>

    </motion.section>;
}


export default function KineticExperience(){

    const [page,setPage]=useState<Page|null>(readPage);

    const [palette,setPalette]=useState(false);

    function navigate(next:Page|null){

        const hash=next
            ?`#/${next.toLowerCase()}`
            :"#/";

        if(window.location.hash!==hash){

            window.history.pushState(
                null,"",hash
            );
        }

        setPage(next);
        setPalette(false);
        window.scrollTo(0,0);
    }

    useEffect(()=>{

        const change=()=>{

            setPage(readPage());
            setPalette(false);
            window.scrollTo(0,0);
        };

        window.addEventListener("popstate",change);
        window.addEventListener("hashchange",change);

        return ()=>{

            window.removeEventListener("popstate",change);
            window.removeEventListener("hashchange",change);
        };

    },[]);

    useEffect(()=>{

        function keys(event:KeyboardEvent){

            if(
                (event.ctrlKey||event.metaKey)
                &&event.key.toLowerCase()==="k"
            ){

                event.preventDefault();

                setPalette(v=>!v);

                return;
            }

            if(event.key==="Escape"&&!palette){

                const target=event.target;

                if(
                    target instanceof Element
                    &&target.closest(
                        "input,textarea,select,[contenteditable=true]"
                    )
                )return;

                if(page)navigate(null);
            }
        }

        window.addEventListener("keydown",keys);

        return ()=>window.removeEventListener(
            "keydown",keys
        );

    },[page,palette]);

    return <MotionConfig reducedMotion="user">

        <AnimatePresence mode="wait">

            {page===null

                ?<motion.div

                    key="landing"

                    initial={{opacity:0}}

                    animate={{opacity:1}}

                    exit={{opacity:0}}

                    transition={{duration:.25}}
                >

                    <IntelligenceHub
                        onSelect={navigate}
                        onPalette={()=>setPalette(true)}
                    />

                </motion.div>

                :<Workspace

                    key={page}
                    page={page}
                    home={()=>navigate(null)}
                    palette={()=>setPalette(true)}
                />
            }

        </AnimatePresence>

        <Dialog.Root
            open={palette}
            onOpenChange={setPalette}
        >

            <Dialog.Portal>

                <Dialog.Overlay
                    className="dialog-overlay"
                />

                <Dialog.Content
                    className="command-dialog"
                >

                    <Dialog.Title className="micro">
                        NOXIS / QUICK ACCESS
                    </Dialog.Title>

                    <Dialog.Description className="sr-only">
                        Select an intelligence workspace.
                    </Dialog.Description>

                    <Dialog.Close
                        className="dialog-close"
                        aria-label="Close palette"
                    >
                        <X size={17}/>
                    </Dialog.Close>

                    <Command>

                        <Command.Input
                            placeholder="Navigate anywhere..."
                        />

                        <Command.List>

                            <Command.Empty>
                                No matching workspace.
                            </Command.Empty>

                            <Command.Item
                                value="Home landing hub"
                                onSelect={()=>navigate(null)}
                            >
                                <ArrowLeft size={16}/>
                                <span>Intelligence hub</span>
                            </Command.Item>

                            {modules.map(item=>

                                <Command.Item

                                    key={item.name}

                                    value={
                                        item.name+" "+item.title
                                    }

                                    onSelect={()=>
                                        navigate(item.name)
                                    }
                                >

                                    <item.icon size={17}/>

                                    <span>{item.title}</span>

                                    <ArrowUpRight size={13}/>

                                </Command.Item>
                            )}

                        </Command.List>

                    </Command>

                </Dialog.Content>

            </Dialog.Portal>

        </Dialog.Root>

    </MotionConfig>;
}
