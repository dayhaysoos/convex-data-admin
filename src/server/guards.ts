import type { DevPanelOperation, MakeDevPanelAPIOptions } from "./config.js";

const DEFAULT_ENV_FLAG = "CONVEX_DEV_PANEL_ENABLED";
const DEFAULT_DEPLOYMENT_ALLOWLIST = [/^dev:/];

function inferDeploymentNameFromUrl(url: string | undefined): string | undefined {
  if (!url) {
    return undefined;
  }

  try {
    const parsed = new URL(url);
    const firstLabel = parsed.hostname.split(".")[0];
    return firstLabel || undefined;
  } catch {
    return undefined;
  }
}

function getDefaultDeploymentName(): string | undefined {
  return (
    process.env.CONVEX_DEPLOYMENT ??
    inferDeploymentNameFromUrl(process.env.CONVEX_CLOUD_URL) ??
    inferDeploymentNameFromUrl(process.env.NEXT_PUBLIC_CONVEX_URL)
  );
}

export async function assertDevPanelAccess(
  ctx: { auth: unknown },
  options: MakeDevPanelAPIOptions,
  operation: DevPanelOperation,
): Promise<{ actorId: string; deploymentName: string | undefined }> {
  const envFlagName = options.envFlagName ?? DEFAULT_ENV_FLAG;
  if (process.env[envFlagName] !== "1") {
    throw new Error(
      `Convex Dev Panel disabled. Run 'npx convex env set ${envFlagName} 1' on this dev deployment.`,
    );
  }

  const deploymentName = (options.getDeploymentName ?? getDefaultDeploymentName)();
  const allowlist = options.deploymentAllowlist ?? DEFAULT_DEPLOYMENT_ALLOWLIST;

  if (!deploymentName) {
    throw new Error(
      "Convex Dev Panel could not resolve deployment name for allowlist checks.",
    );
  }

  if (!allowlist.some((rule) => rule.test(deploymentName))) {
    throw new Error(
      `Convex Dev Panel blocked for deployment '${deploymentName}'.`,
    );
  }

  const actor = await options.authorizeAdmin(ctx, operation);
  if (!actor?.actorId) {
    throw new Error("Convex Dev Panel requires an authenticated local admin actor.");
  }

  return {
    actorId: actor.actorId,
    deploymentName,
  };
}
