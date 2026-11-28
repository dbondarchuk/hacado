export type ConnectedAppRef = {
  appId: string;
  appName: string;
};

export function describeConnectedApps(apps: ConnectedAppRef[] | undefined) {
  return (apps ?? []).map((app) => ({
    appId: app.appId,
    appName: app.appName,
  }));
}
