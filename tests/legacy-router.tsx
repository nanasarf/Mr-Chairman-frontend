// Exercise the retained recovery and authorization components in isolation.
// The production AppRoutes intentionally has no legacy simulation URLs.
import { Routes, Route } from 'react-router-dom';
import { Shell } from '../src/app/shell';
import { Protected, Forbidden } from '../src/features/auth/pages';
import { SessionSetupPage } from '../src/features/instructor/sessions';
import { SimulationWorkspace } from '../src/features/simulation/workspace';

export function AppRoutes(){
  return <Routes>
    <Route element={<Protected/>}>
      <Route path="/forbidden" element={<Forbidden/>}/>
      <Route element={<Shell/>}>
        <Route path="/simulation/:sessionId" element={<SimulationWorkspace/>}/>
        <Route element={<Protected role="Student"/>}>
          <Route path="/student/sessions/:sessionId" element={<SimulationWorkspace/>}/>
        </Route>
        <Route element={<Protected role="Instructor"/>}>
          <Route path="/instructor/sessions/:sessionId/setup" element={<SessionSetupPage/>}/>
          <Route path="/instructor/sessions/:sessionId/runtime" element={<SimulationWorkspace/>}/>
          <Route path="/instructor/*" element={<div>Instructor</div>}/>
        </Route>
      </Route>
    </Route>
  </Routes>
}
