import { ConnectedAppStatusWithText } from "@hacado/types/apps";

export type CarddavConfiguration = {
  username: string;
  password: string;
  carddavUrl: string;
};

export type CarddavRequestInstallActionResponse = ConnectedAppStatusWithText & {
  data: CarddavConfiguration;
};

export type CarddavRequestResetPasswordActionResponse = {
  password: string;
};

export type CarddavRequestGetConfigurationActionResponse = {
  data: CarddavConfiguration;
};
