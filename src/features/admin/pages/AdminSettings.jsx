import StoreSettingsForm from "../components/StoreSettingsForm";
import { useSettings } from "../../../context/SettingsContext";
import { useProducts } from "../../../context/ProductContext";

export default function AdminSettings() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const { restoreSamples } = useProducts();

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Shop</p>
        <h1 className="font-display text-4xl">Settings</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          These values live in local storage for now. The same form will write to MongoDB Atlas once the API switch is on.
        </p>
      </div>
      <StoreSettingsForm
        settings={settings}
        onSave={updateSettings}
        onResetSettings={resetSettings}
        onRestore={restoreSamples}
      />
    </div>
  );
}
