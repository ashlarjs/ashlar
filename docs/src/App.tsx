import { AshlarRuntime } from "ashlarjs";
import { NavigationProgress } from "quartzdocs";
import { Loading } from "solid-js";
import { Router } from "./router";
import "quartzdocs/styles.css";

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <AshlarRuntime />
          <NavigationProgress />
          <Loading>{props.children}</Loading>
        </>
      )}
    </Router>
  );
}
