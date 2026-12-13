import { AshlarRuntime } from "ashlarjs";
import { Loading } from "solid-js";
import { Router } from "./router";
import "quartzdocs/styles.css";

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <AshlarRuntime />
          <Loading>{props.children}</Loading>
        </>
      )}
    </Router>
  );
}
