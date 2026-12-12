// plugins/builder（builder:generator）は my-gadgetry の build 直後（replace-aliases 前）の dist も読み込むため、
// このエントリから辿るモジュールでは ~internal / ~core のパスエイリアスを使わず相対パスで import する
export * from '../../../_internal/dev-ops/package-generator/generate-alias.js'
