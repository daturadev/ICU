import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Results from './pages/Results'
import Graph from './pages/Graph'
import About from './pages/About'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/"        element={<Home />} />
        <Route path="/results" element={<Results />} />
        <Route path="/graph"   element={<Graph />} />
        <Route path="/about"   element={<About />} />
      </Routes>
    </Layout>
  )
}
