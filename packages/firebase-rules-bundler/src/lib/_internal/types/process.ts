export const ENVS = {
  PACKAGE_VERSION: 'PACKAGE_VERSION',
} as const
export type Env = (typeof ENVS)[keyof typeof ENVS]
