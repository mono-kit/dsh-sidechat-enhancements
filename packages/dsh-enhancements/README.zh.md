# @monozx/dsh-enhancements

DSH 增强插件的管理入口。从 **Plugins → DSH Enhancements** 打开，可以查看本仓库提供的插件 bundle、是否已安装和启用，并安装、启用、停用或卸载它们。当前目录中是唯一的 `@monozx/dsh-sidechat-enhancements` bundle。

所有状态变更都通过 DSH 自带的 Plugin Manager Remote 完成；本包不保存第二份启用状态，也不直接修改 profile 文件。各增强插件不依赖这个管理包，所以管理包被卸载或不可用时不影响它们工作。

本 bundle 不声明 `engines.dsh`。面板会检查所需的 Plugin Manager 方法，缺失时显示不可用说明。
