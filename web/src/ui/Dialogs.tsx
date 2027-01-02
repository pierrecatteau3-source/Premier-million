import type { ReactNode } from "react";
import { useApp } from "@/data/app";
import { ActionsDialog } from "./analyse/ActionsDialog";
import { CurveDetail } from "./analyse/CurveDetail";
import { GoalDetail } from "./analyse/GoalCard";
import { SplitDetail } from "./analyse/SplitDetail";
import { AdminForm, DeleteAccountForm, InstallForm, PasswordForm } from "./forms/AccountForms";
import { EditAssetForm } from "./forms/AssetForm";
import { BitpandaForm, RestoreForm } from "./forms/DataForms";
import { EstimateForm } from "./forms/EstimateForm";
import { JoinGroupForm, NewGroupForm } from "./forms/GroupForms";
import { MovementForm } from "./forms/MovementForm";
import { NotedForm } from "./forms/NotedForm";
import { OperationForm, PaidForm } from "./forms/OperationForm";
import { nav, useNav, type DialogState } from "./nav";

const close = (): void => nav.closeDialog();
const SIMPLE: Record<Exclude<DialogState["type"], "asset" | "noted" | "estimate" | "movement">, () => ReactNode> = {
  bitpanda: () => <BitpandaForm onClose={close} />,
  restore: () => <RestoreForm onClose={close} />,
  password: () => <PasswordForm onClose={close} />,
  deleteAccount: () => <DeleteAccountForm onClose={close} />,
  admin: () => <AdminForm onClose={close} />,
  install: () => <InstallForm onClose={close} />,
  newGroup: () => <NewGroupForm onClose={close} />,
  joinGroup: () => <JoinGroupForm onClose={close} />,
  paid: () => <PaidForm onClose={close} />,
  curve: () => <CurveDetail onClose={close} />,
  goal: () => <GoalDetail onClose={close} />,
  split: () => <SplitDetail onClose={close} />,
  actions: () => <ActionsDialog onClose={close} />,
};

/** La fenêtre ouverte par-dessus l'écran, s'il y en a une. */
export function Dialogs() {
  const { dialog } = useNav();
  const { assets } = useApp().facts;
  if (!dialog) return null;
  if (dialog.type === "asset") return <EditAssetForm key={dialog.asset.id} asset={dialog.asset} onClose={close} />;
  if (dialog.type !== "noted" && dialog.type !== "estimate" && dialog.type !== "movement") return SIMPLE[dialog.type]();
  const asset = assets.find((a) => a.id === dialog.assetId);
  if (!asset) return null;
  if (dialog.type !== "movement") return dialog.type === "noted" ? <NotedForm key={asset.id} asset={asset} onClose={close} /> : <EstimateForm key={asset.id} asset={asset} onClose={close} />;
  return dialog.movement ? <MovementForm key={dialog.movement.id} asset={asset} movement={dialog.movement} onClose={close} /> : <OperationForm key={asset.id} asset={asset} kind={dialog.kind} onClose={close} />;
}
