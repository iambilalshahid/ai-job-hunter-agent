import { startControlApi } from "./src/services/control-api";
import { client, registerClientEvents } from "./src/services/client";
import { startPolling } from "./src/services/forwarding";

// Keep the original startup order: poll timer, client events, control API, initialize.
startPolling(client);
registerClientEvents();
startControlApi(client);
client.initialize();
