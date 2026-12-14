import { Title } from "@solidjs/meta";
import { AshlarRuntime } from "ashlarjs";
import { Loading, type ParentProps } from "solid-js";
import { paths, Router } from "./router";
import "./styles.css";

function Mark() {
  return (
    <svg class="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M30.6 8.5 9 56h15.5l6.1-13.6z" fill="currentColor" />
      <path d="M33.4 8.5 55 56H39.5l-6.1-13.6z" fill="currentColor" opacity="0.42" />
    </svg>
  );
}

function Layout(props: ParentProps) {
  return (
    <div class="page">
      <Title>__APP_TITLE__</Title>
      <AshlarRuntime />
      <header class="header">
        <div class="shell header-inner">
          <a class="brand" href={paths()}>
            <Mark />
            <span>__APP_TITLE__</span>
          </a>
          <nav class="nav" aria-label="Primary">
            <a href={paths()}>Home</a>
            <a href={paths.about()}>About</a>
            <a href="https://js.ashlarui.com/docs" target="_blank" rel="noreferrer">
              Docs
            </a>
          </nav>
        </div>
      </header>
      <main class="shell main">
        <Loading>{props.children}</Loading>
      </main>
      <footer class="footer">
        <div class="shell footer-inner">
          <span>Built with AshlarJS</span>
          <a href="https://js.ashlarui.com/llms.txt" target="_blank" rel="noreferrer">
            llms.txt
          </a>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return <Router>{(props) => <Layout>{props.children}</Layout>}</Router>;
}
