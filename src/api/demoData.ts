// Captured from a real Control API (v5.0.0) with the example config.
import type { Config, Plan } from './types'

export const DEMO_CONFIG: Config = {
    "sessionPath": "sessions",
    "headless": false,
    "clusters": 1,
    "rewardsMode": "browser",
    "errorDiagnostics": false,
    "ensureStreakProtection": true,
    "autoClaimPunchcardRewards": false,
    "continueOnBotWarning": false,
    "skipNonPointTasks": true,
    "accountDelay": {
        "min": "1min",
        "max": "3min"
    },
    "taskDelay": {
        "min": "15sec",
        "max": "30sec"
    },
    "workers": {
        "doDailySet": true,
        "doClaimBonusPoints": true,
        "doMorePromotions": true,
        "doPunchCards": true,
        "doAppPromotions": true,
        "doDesktopSearch": true,
        "doMobileSearch": true,
        "doBonusSearches": false,
        "doDailyCheckIn": true,
        "doReadToEarn": true,
        "doActivateSearchPerk": true,
        "doVisualSearch": true
    },
    "activities": {
        "urlReward": true,
        "searchOnBing": true
    },
    "searchOnBingLocalQueries": false,
    "globalTimeout": "30sec",
    "searchSettings": {
        "maxSearchOnBingAttempts": 3,
        "scrollRandomResults": false,
        "clickRandomResults": false,
        "runOnZeroPoints": false,
        "maxBonusSearches": 110,
        "parallelSearching": true,
        "clusterSearch": true,
        "useAccountLocale": true,
        "queryEngines": [
            "google",
            "local",
            "wikipedia",
            "rss.googleNews"
        ],
        "searchResultVisitTime": "10sec",
        "searchDelay": {
            "min": "30sec",
            "max": "1min"
        },
        "readDelay": {
            "min": "30sec",
            "max": "1min"
        }
    },
    "experimental": {
        "blockMedia": false,
        "edgeBrowsing": false,
        "browserSearchApiReport": false
    },
    "debugLogs": false,
    "consoleLogFilter": {
        "enabled": false,
        "mode": "whitelist",
        "levels": [
            "error",
            "warn"
        ],
        "keywords": [
            "starting account",
            "Fraud_UserWarning_BotScore_UX"
        ],
        "regexPatterns": []
    },
    "proxy": {
        "queryEngine": true,
        "ignoreCertificateErrors": false
    },
    "webhook": {
        "discord": {
            "enabled": false,
            "url": ""
        },
        "telegram": {
            "enabled": false,
            "botToken": "",
            "chatId": ""
        },
        "ntfy": {
            "enabled": false,
            "url": "",
            "topic": "",
            "token": "",
            "title": "Microsoft-Rewards-Script",
            "tags": [
                "bot",
                "notify"
            ],
            "priority": 3
        },
        "webhookLogFilter": {
            "enabled": false,
            "mode": "whitelist",
            "levels": [
                "error"
            ],
            "keywords": [
                "starting account",
                "select number",
                "collected",
                "Fraud_UserWarning_BotScore_UX"
            ],
            "regexPatterns": []
        }
    }
}

export const DEMO_PLAN: Plan = {
    "version": 2,
    "browserRequirements": {
        "desktop": [
            "rendered Rewards tasks"
        ],
        "mobile": [
            "rendered Rewards tasks"
        ]
    },
    "mode": "browser",
    "desktopProfile": "msrewards-desktop",
    "enabledWorkers": [
        "doDailySet",
        "doMorePromotions",
        "doClaimBonusPoints",
        "doPunchCards",
        "doAppPromotions",
        "doDesktopSearch",
        "doMobileSearch",
        "doDailyCheckIn",
        "doReadToEarn",
        "doActivateSearchPerk",
        "doVisualSearch"
    ],
    "appApiWorkers": [
        "doDailyCheckIn",
        "doAppPromotions",
        "doReadToEarn"
    ],
    "unsupportedWorkers": [],
    "pointClaims": "api",
    "edgeBrowsing": "disabled",
    "browserSearchApiReport": "disabled",
    "browserTaskOrder": [
        "flyout",
        "earn-remaining",
        "search",
        "final-claims-and-balance",
        "close"
    ],
    "globalTimeout": "30sec",
    "ignoredSettings": [],
    "desktopSession": "Signs in first. Retains its browser for rendered Rewards tasks; closes when browser work finishes",
    "mobileSession": "Opens alongside desktop searches when needed. Retains its browser for rendered Rewards tasks; closes when browser work finishes",
    "searchQuota": "Unavailable until authenticated Rewards data is read",
    "queryLocale": "account",
    "queryEngines": [
        "google",
        "local",
        "wikipedia",
        "rss.googleNews"
    ],
    "changesApply": "Next run; restart the API for its environment settings",
    "configWarnings": []
}
