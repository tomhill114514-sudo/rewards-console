import { ApiError } from '../api/client'

const CONFLICTS: Record<string, string> = {
    ALREADY_RUNNING: '已有任务在运行，请等它结束或先停止。',
    NOT_RUNNING: '当前没有正在运行的任务。',
    RUN_CHANGED: '正在运行的任务已经换了一个，请刷新后再操作。',
    SESSION_NOT_FOUND: '没有找到该账号保存的会话。'
}

/** A short Chinese explanation of a failed request, with the fix when there is one. */
export function describeError(err: unknown): string {
    if (!(err instanceof ApiError)) return err instanceof Error ? err.message : String(err)
    switch (err.status) {
        case 0:
            return '无法连接 Control API。请确认已在脚本目录运行 npm run api。'
        case 401:
            return 'Token 不正确或缺失，请在连接设置中填写 API_TOKEN。'
        case 403:
            if (/API_ALLOW_\w+=true/.test(err.message)) {
                const flag = err.message.match(/API_ALLOW_\w+=true/)![0]
                return `该操作在 API 中未开启：请在脚本的 .env 中加入 ${flag} 并重启 API。`
            }
            return `请求被拒绝：${err.message}`
        case 409:
            return (err.code && CONFLICTS[err.code]) || err.message
        case 412:
            return '配置已在别处被修改，请重新加载后再保存。'
        case 422: {
            const errors = (err.body as { errors?: unknown } | null)?.errors
            const list = Array.isArray(errors) ? errors.map(String).join('；') : err.message
            return `配置校验失败：${list}`
        }
        case 503:
            return `服务暂时不可用：${err.message}`
        default:
            return err.message
    }
}
