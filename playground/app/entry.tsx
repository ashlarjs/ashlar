import { render } from "@solidjs/web";
import { AshlarRouter } from "ashlarjs/router";
import * as manifest from "virtual:ashlarjs/routes";
import "./styles.css";

render(() => <AshlarRouter manifest={manifest} />, document.getElementById("root")!);
