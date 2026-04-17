import { createBrowserRouter } from "react-router-dom";
import PrivateRoute from "./guards/PrivateRoute";
import PublicRoute from "./guards/PublicRoute";
import GroupCallPage from "@/pages/practice/GroupCallPage";

const router = createBrowserRouter([
  {
    element: <PublicRoute />,
    children: [
      { path: "/login", element: <div>Login</div> },
      { path: "/register", element: <div>Register</div> },
    ],
  },
  {
    element: <PrivateRoute />,
    children: [
      { path: "/", element: <div>Home</div> },
      { path: "/practice/group-call", element: <GroupCallPage /> },
    ],
  },
  {
    path: "*",
    element: <div>404 - Not Found</div>,
  },
]);

export default router;
