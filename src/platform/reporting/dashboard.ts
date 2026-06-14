import {
  opticalFlow,
  platformModules,
  reportingSlices,
  roadmapPhases,
  riskRegister,
} from '#/app/fixtures/platform-summary'

export function buildDashboardSummary() {
  return {
    generatedAt: new Date().toISOString(),
    modules: platformModules,
    roadmap: roadmapPhases,
    reporting: reportingSlices,
    opticalFlow,
    risks: riskRegister,
    nonFunctionalTargets: {
      availability: '99.9% monthly availability',
      responseTime: 'Median back-office response under 500 ms',
      scale: '100 tenants, 500 branches, 10M orders without re-partitioning the core model',
    },
  }
}
