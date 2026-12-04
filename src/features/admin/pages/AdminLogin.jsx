import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import Input from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import { appConfig } from "../../../config/appConfig";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const signedIn = sessionStorage.getItem(appConfig.storageKeys.adminSession) === "1";

  if (signedIn) return <Navigate to="/admin" replace />;

  const submit = (event) => {
    event.preventDefault();
    if (password !== appConfig.adminPassword) {
      setError("That password does not open the desk.");
      return;
    }
    sessionStorage.setItem(appConfig.storageKeys.adminSession, "1");
    navigate("/admin");
  };

  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[2rem] border border-line bg-foam p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.18em] text-muted">Madiha</p>
        <h1 className="mt-2 font-display text-4xl">Store desk</h1>
        <p className="mt-2 text-sm text-muted">Phase 1 password: {appConfig.adminPassword}</p>
        <div className="mt-6">
          <Input
            label="Password"
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
        </div>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
        <Button type="submit" className="mt-5 w-full">Enter</Button>
      </form>
    </main>
  );
}
