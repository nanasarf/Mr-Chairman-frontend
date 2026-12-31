import {LearningProfile} from "./LearningProfile";
import { Chairman } from './Chairman';
import { StudentHome, StudentClassroomsPage, StudentClassroomPage } from '../features/student/home';
import { ClassroomListPage, ClassroomDetailPage } from '../features/instructor/classrooms';
import { useEffect } from 'react'; import { Navigate, Route, Routes, useLocation } from 'react-router-dom'; import { Protected, LoginPage, RegisterPage, InstructorRegistrationPage, Forbidden, homeFor } from '../features/auth/pages'; import { Shell } from './shell'; import { useAuth } from './runtime'; 
function HomeRedirect(){return <Navigate to={homeFor(useAuth().user)} replace/>} function RouteFocus(){const{pathname}=useLocation();useEffect(()=>{document.getElementById('main')?.focus();window.scrollTo?.(0,0)},[pathname]);return null}
export function AppRoutes(){return <><RouteFocus/><Routes>
  <Route path="/auth/register" element={<RegisterPage/>}/>
  <Route path="/auth/instructor/register" element={<InstructorRegistrationPage/>}/>
  <Route path="/auth/*" element={<LoginPage/>}/>
  <Route element={<Protected/>}>
    <Route path="/forbidden" element={<Forbidden/>}/>
    <Route element={<Shell/>}>
      <Route index element={<HomeRedirect/>}/>
      <Route element={<Protected role="Instructor"/>}>
        <Route path="/instructor" element={<Chairman teaching/>}/>
        <Route path="/instructor/assignments" element={<Chairman teaching results/>}/>
        <Route path="/instructor/classrooms" element={<ClassroomListPage/>}/>
        <Route path="/instructor/classrooms/:classroomId" element={<ClassroomDetailPage/>}/>
      </Route>
      <Route element={<Protected role="Student"/>}>
        <Route path="/student" element={<Chairman/>}/>
        <Route path="/student/progress" element={<LearningProfile/>}/>
        <Route path="/student/join" element={<StudentHome/>}/>
        <Route path="/student/classrooms" element={<StudentClassroomsPage/>}/>
        <Route path="/student/classrooms/:classroomId" element={<StudentClassroomPage/>}/>
      </Route>
      <Route path="*" element={<section className="state"><h1>Page not found</h1><p>Choose a workspace from the navigation.</p></section>}/>
    </Route>
  </Route>
</Routes></>}
