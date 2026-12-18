export const label = (map: Record<string, string>, key: string | null | undefined, fallback = '—'): string =>
    key ? (map[key] ?? key.replace(/[-_]/g, ' ')) : fallback

export const STATE_LABEL: Record<string, string> = {
    idle: '空闲',
    starting: '启动中',
    running: '运行中',
    stopping: '正在停止'
}

export const OUTCOME_LABEL: Record<string, string> = {
    running: '进行中',
    completed: '已完成',
    partial: '部分完成',
    interrupted: '中断',
    cancelled: '已取消',
    failed: '失败',
    skipped: '已跳过',
    pending: '等待中',
    complete: '已完成'
}

export const OPERATION_LABEL: Record<string, string> = {
    rewards: '积分任务',
    'session-regeneration': '重新登录'
}

export const ACTIVITY_LABEL: Record<string, string> = {
    doClaimBonusPoints: '领取奖励积分',
    doEnsureStreakProtection: '连胜保护',
    doClaimReward: '领取打卡奖励',
    doActivateSearchPerk: '搜索加成',
    'search-on-bing': '在必应上探索',
    'app-data': '应用数据',
    'app-reward': '应用奖励',
    'read-to-earn': '阅读赚积分',
    'daily-check-in': '每日签到',
    'url-reward': '网页奖励',
    'punchcard-data': '打卡数据',
    'browser-search-api-report': '实验 API 搜索',
    'visual-search': '视觉搜索',
    'edge-browsing': 'Edge 浏览',
    'daily-set': '每日任务集',
    quiz: '测验',
    poll: '投票',
    search: '搜索',
    'desktop-search': '电脑端搜索',
    'mobile-search': '手机端搜索',
    'bonus-search': '额外搜索',
    promotion: '推广活动',
    punchcard: '打卡活动'
}

export const SOURCE_LABEL: Record<string, string> = {
    search: '搜索',
    bonus: '额外搜索',
    read: '阅读',
    checkIn: '签到',
    dailySet: '每日任务',
    promotions: '推广',
    punchcards: '打卡',
    claim: '领取',
    app: '应用'
}

export const REASON_LABEL: Record<string, string> = {
    'offer-not-present': '当前账号数据中没有此活动',
    'offer-unavailable': '此账号不可参加该活动',
    'perk-unavailable': '账号没有搜索加成',
    'offer-locked': '活动已锁定或需前置条件',
    'offer-disabled': '活动已被停用',
    'offer-not-yet-available': '活动尚未开放',
    'already-active': '已激活',
    'already-complete': '早已完成',
    'quota-incomplete': '搜索额度未用完',
    'mobile-not-applicable': '仅适用于电脑端',
    'activation-not-confirmed': '已尝试激活，但无法确认结果',
    'no-protection-days': '没有剩余的连胜保护天数'
}

export const WORKER_LABEL: Record<string, { name: string; hint: string }> = {
    doDailySet: { name: '每日任务集', hint: '每天的三项小任务' },
    doClaimBonusPoints: { name: '领取奖励积分', hint: '领取待领取的额外积分' },
    doMorePromotions: { name: '更多推广活动', hint: '"更多活动" 区域的任务' },
    doPunchCards: { name: '打卡活动', hint: '多步骤的每周任务' },
    doAppPromotions: { name: '应用推广', hint: '手机应用内的活动' },
    doDesktopSearch: { name: '电脑端搜索', hint: '完成电脑端搜索额度' },
    doMobileSearch: { name: '手机端搜索', hint: '完成手机端搜索额度' },
    doBonusSearches: { name: '额外搜索', hint: '在额度之外继续搜索' },
    doDailyCheckIn: { name: '每日签到', hint: '应用内的签到奖励' },
    doReadToEarn: { name: '阅读赚积分', hint: '阅读资讯文章' },
    doActivateSearchPerk: { name: '搜索加成', hint: '激活搜索积分倍数' },
    doVisualSearch: { name: '视觉搜索', hint: '必应视觉搜索任务' }
}

export const LEVEL_LABEL = (level: number | null | undefined): string =>
    level === null || level === undefined ? '等级未知' : `${level} 级`
