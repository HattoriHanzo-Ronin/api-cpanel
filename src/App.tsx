import { useState } from 'react'
import './styles/App.css'

const ASSET_BASE_URL = `${import.meta.env.BASE_URL}assets/`
const HERO_URL = `${ASSET_BASE_URL}hero.png`
const REACT_LOGO_URL = `${ASSET_BASE_URL}react.svg`
const VITE_LOGO_URL = `${ASSET_BASE_URL}vite.svg`

function App() {
  const [count, setCount] = useState<number>(0)

  return (
    <>
      <section id="center">
        <div className="hero">
          <img src={HERO_URL} className="base" width="170" height="179" alt="" />
          <img src={REACT_LOGO_URL} className="framework" alt="React logo" />
          <img src={VITE_LOGO_URL} className="vite" alt="Vite logo" />
        </div>
        <div>
          <h1>Get started</h1>
          <p>
            Edit <code>src/App.tsx</code> and save to test <code>HMR</code>
          </p>
        </div>
        <button
          type="button"
          className="counter"
          onClick={() => setCount((previousCount) => previousCount + 1)}
        >
          Count is {count}
        </button>
      </section>

      <div className="ticks"></div>

      <section id="next-steps">
        <div id="docs">
          <h2>Documentation</h2>
          <p>Your questions, answered</p>
          <ul>
            <li>
              <a href="https://vite.dev/" target="_blank">
                <img className="logo" src={VITE_LOGO_URL} alt="" />
                Explore Vite
              </a>
            </li>
            <li>
              <a href="https://react.dev/" target="_blank">
                <img className="button-icon" src={REACT_LOGO_URL} alt="" />
                Learn more
              </a>
            </li>
          </ul>
        </div>
        <div id="social">
          <h2>Connect with us</h2>
          <p>Join the Vite community</p>
          <ul>
            <li>
              <a href="https://github.com/vitejs/vite" target="_blank">
                GitHub
              </a>
            </li>
            <li>
              <a href="https://chat.vite.dev/" target="_blank">
                Discord
              </a>
            </li>
            <li>
              <a href="https://x.com/vite_js" target="_blank">
                X.com
              </a>
            </li>
            <li>
              <a href="https://bsky.app/profile/vite.dev" target="_blank">
                Bluesky
              </a>
            </li>
          </ul>
        </div>
      </section>

      <div className="ticks"></div>
      <section id="spacer"></section>
    </>
  )
}

export default App
