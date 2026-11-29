import {
    useEffect,
    useState
} from "react";

export interface Connection {
    protocol: string;
    local_address: string;
    local_port: number;
    remote_address: string;
    remote_port: number;
    state: string;
    pid: number;
    process: string | null;
}

export interface NetworkSnapshot {
    timestamp: string;
    sample: number;
    interface: string;
    sample_interval_seconds: number;

    traffic: {
        rx_mbps: number;
        tx_mbps: number;
        rx_bytes_total: number;
        tx_bytes_total: number;
        rx_unicast_packets_per_second: number;
        tx_unicast_packets_per_second: number;
    };

    network: {
        established_tcp: number;
        tcp_total: number;
        udp_endpoints: number;
        tcp_states: Record<string, number>;
    };

    connections: Connection[];
    limitations: string[];
}

interface Envelope {
    status: string;
    live: boolean;
    age_seconds: number | null;
    ai_classification: boolean;
    snapshot: NetworkSnapshot | null;
}

export interface ConnectionEvent {
    id: string;
    timestamp: string;
    type: "OBSERVED" | "DISAPPEARED";
    connection: Connection;
}

interface LiveState {
    status: string;
    snapshot: NetworkSnapshot | null;
    history: NetworkSnapshot[];
    age: number | null;
    events: ConnectionEvent[];
}

function key(c: Connection) {
    return [
        c.protocol,
        c.local_address,
        c.local_port,
        c.remote_address,
        c.remote_port,
        c.pid
    ].join("|");
}

let state: LiveState = {
    status: "connecting",
    snapshot: null,
    history: [],
    age: null,
    events: []
};

const listeners = new Set<() => void>();

let source: EventSource | null = null;

let timer: ReturnType<typeof setInterval> | null = null;

let lastEvent = 0;

function publish(next: LiveState) {
    state = next;
    listeners.forEach(fn => fn());
}

function connect() {

    if (source) return;

    lastEvent = Date.now();

    source = new EventSource("/api/live/stream");

    source.addEventListener("network", event => {

        try {

            const data: Envelope = JSON.parse(event.data);

            lastEvent = Date.now();

            if (!data.live || !data.snapshot) {

                publish({
                    ...state,
                    status: data.status,
                    snapshot: null,
                    age: data.age_seconds
                });

                return;
            }

            const snapshot = data.snapshot;

            const previous = state.history.at(-1);

            const fresh =
                previous?.timestamp !== snapshot.timestamp;

            let events = state.events;

            if (fresh && state.snapshot) {

                const oldConnections = new Map(
                    state.snapshot.connections.map(
                        c => [key(c), c]
                    )
                );

                const newConnections = new Map(
                    snapshot.connections.map(
                        c => [key(c), c]
                    )
                );

                const changes: ConnectionEvent[] = [];

                newConnections.forEach((c, id) => {

                    if (!oldConnections.has(id)) {

                        changes.push({
                            id: snapshot.timestamp + id + "new",
                            timestamp: snapshot.timestamp,
                            type: "OBSERVED",
                            connection: c
                        });
                    }
                });

                oldConnections.forEach((c, id) => {

                    if (!newConnections.has(id)) {

                        changes.push({
                            id: snapshot.timestamp + id + "gone",
                            timestamp: snapshot.timestamp,
                            type: "DISAPPEARED",
                            connection: c
                        });
                    }
                });

                events = [...changes, ...events].slice(0, 100);
            }

            publish({

                status: "live",
                snapshot,
                age: data.age_seconds,

                history: fresh
                    ? [...state.history, snapshot].slice(-120)
                    : state.history,

                events
            });

        } catch {

            publish({
                ...state,
                status: "invalid",
                snapshot: null,
                age: null
            });
        }
    });

    source.onerror = () => {

        publish({
            ...state,
            status: "reconnecting",
            snapshot: null,
            age: null
        });
    };

    timer = setInterval(() => {

        if (Date.now() - lastEvent > 6000) {

            publish({
                ...state,
                status: "disconnected",
                snapshot: null,
                age: null
            });
        }

    }, 2000);
}

function disconnect() {

    source?.close();
    source = null;

    if (timer) clearInterval(timer);
    timer = null;

    state = {
        ...state,
        status: "connecting",
        snapshot: null,
        age: null
    };
}

export function useLiveNetwork() {

    const [current, setCurrent] = useState(state);

    useEffect(() => {

        const update = () => setCurrent(state);

        listeners.add(update);

        connect();
        update();

        return () => {

            listeners.delete(update);

            if (!listeners.size) {
                disconnect();
            }
        };

    }, []);

    return current;
}
