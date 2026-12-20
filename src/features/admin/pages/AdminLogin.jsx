import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import Input from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import brandLogo from "../../../assets/brand/logo-horizontal.png";
import { useSettings } from "../../../context/SettingsContext";
import { isAdminSignedIn, loginAdmin } from "../../../services/authService";
import { appConfig } from "../../../config/appConfig";

export default function AdminLogin() {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (isAdminSignedIn()) return <Navigate to="/admin" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await loginAdmin(password);
      navigate("/admin");
    } catch (err) {
      setError(err.message || "That password does not open the desk.");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[2rem] border border-line bg-foam p-6 shadow-sm">
        <img
          src={brandLogo}
          alt={settings.storeName}
          className="h-8 w-auto object-contain"
        />
        <h1 className="mt-4 font-display text-4xl">Store desk</h1>
        <p className="mt-2 text-sm text-muted">
          {appConfig.useRemoteApi
            ? "Enter the desk password configured on the server."
            : "Enter the desk password from the shop environment file."}
        </p>
        <div className="mt-6 space-y-4">
          <Input
            label="Password"
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            maxLength={256}
          />
        </div>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
        <Button type="submit" disabled={pending} className="mt-5 w-full">
          {pending ? "Signing in..." : "Enter"}
        </Button>
      </form>
    </main>
  );
}
