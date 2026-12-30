import type { ReactNode } from "react";
import { useApp } from "@/data/app";
import { AdminForm, DeleteAccountForm, InstallForm, PasswordForm } from "./forms/AccountForms";
import { EditAssetForm, NewAssetForm } from "./forms/AssetForm";
import { BitpandaForm, RestoreForm } from "./forms/DataForms";
import { EstimateForm } from "./forms/EstimateForm";
import { JoinGroupForm, NewGroupForm } from "./forms/GroupForms";
import { MovementForm } from "./forms/MovementForm";
import { FileForm } from "./forms/FileForm";
import { HoldingsForm } from "./forms/HoldingsForm";
import { ImportForm } from "./forms/ImportForm";
import { ProfileForm } from "./forms/ProfileForm";
import { game, useGame, type DialogState } from "./game";

const close = (): void => game.closeDialog();
const SIMPLE: Record<Exclude<DialogState["type"], "asset" | "movement" | "estimate">, () => ReactNode> = {
  profile: () => <ProfileForm onClose={close} />,
  import: () => <ImportForm onClose={close} />,
  holdings: () => <HoldingsForm onClose={close} />,
  file: () => <FileForm onClose={close} />,
  bitpanda: () => <BitpandaForm onClose={close} />,
  restore: () => <RestoreForm onClose={close} />,
  password: () => <PasswordForm onClose={close} />,
  deleteAccount: () => <DeleteAccountForm onClose={close} />,
  admin: () => <AdminForm onClose={close} />,
  install: () => <InstallForm onClose={close} />,
  newGroup: () => <NewGroupForm onClose={close} />,
  joinGroup: () => <JoinGroupForm onClose={close} />,
};

/** La fenêtre ouverte par-dessus le jeu, s'il y en a une. */
export function Dialogs() {
  const { dialog } = useGame();
  const { assets } = useApp().facts;
  if (!dialog) return null;
  if (dialog.type === "asset") return dialog.asset ? <EditAssetForm key={dialog.asset.id} asset={dialog.asset} onClose={close} /> : <NewAssetForm onClose={close} />;
  if (dialog.type === "movement" || dialog.type === "estimate") {
    const asset = assets.find((a) => a.id === dialog.assetId);
    if (!asset) return null;
    return dialog.type === "estimate" ? <EstimateForm key={asset.id} asset={asset} onClose={close} /> : <MovementForm key={dialog.movement?.id ?? `${asset.id}-${dialog.kind}`} asset={asset} kind={dialog.kind} movement={dialog.movement} onClose={close} />;
  }
  return SIMPLE[dialog.type]();
}
