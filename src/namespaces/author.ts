// filepath: packages/bilibili-toy/src/namespaces/author.ts
//
// 作者能力 —— SDK 骨架。空响应兜底由 mock/defaults.ts 提供。

import { defineNamespace, defineCapability, defineSdkCapability } from '../namespace'
import {
  annualReportDefault,
  authorProfileDefault,
  authorRelationDefault,
  authorVideoRangeDefault,
  authorVideosDefault
} from '../mock/defaults'

export const author = defineNamespace('author', {
  profile: defineCapability('getAuthorProfile').mock(authorProfileDefault),
  videos: defineCapability('getAuthorVideos').mock(authorVideosDefault),
  videoRange: defineSdkCapability('getAuthorVideoRange').mock(authorVideoRangeDefault),
  relation: defineCapability('getAuthorRelation').mock(authorRelationDefault),
  annualReport: defineSdkCapability('getAnnualReport').mock(annualReportDefault)
})
