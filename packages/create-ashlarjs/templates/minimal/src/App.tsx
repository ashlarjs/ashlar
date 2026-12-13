import { Title } from "@solidjs/meta";
import { AshlarRuntime } from "ashlarjs";
import { Loading, type ParentProps } from "solid-js";
import { paths, Router } from "./router";
import "./styles.css";

function Layout(props: ParentProps) {
  return (
    <div class="shell">
      <Title>__APP_TITLE__</Title>
      <AshlarRuntime />
      <header class="header">
        <a class="brand" href={paths()}>
          __APP_TITLE__
        </a>
        <nav class="nav">
          <a href={paths()}>Home</a>
          <a href={paths.about()}>About</a>
        </nav>
      </header>
      <main class="main">
        <Loading>{props.children}</Loading>
      </main>
    </div>
  );
}

export default function App() {
  return <Router>{(props) => <Layout>{props.children}</Layout>}</Router>;
}
