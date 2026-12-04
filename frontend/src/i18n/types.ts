export type AppLocale = "en" | "de" | "ar" | "fr";

export type TextDir = "ltr" | "rtl";

export interface LocaleMeta {
  code: AppLocale;
  label: string;
  nativeLabel: string;
  dir: TextDir;
}

export interface TranslationDict {
  app: {
    title: string;
    subtitle: string;
    pipelineLive: string;
    pipelineOffline: string;
  };
  nav: {
    jobs: string;
    applications: string;
    whatsapp: string;
    resumes: string;
    settings: string;
    signOut: string;
  };
  common: {
    loading: string;
    refresh: string;
    retry: string;
    cancel: string;
    close: string;
    save: string;
    clear: string;
    delete: string;
    view: string;
    back: string;
    active: string;
    inactive: string;
    connected: string;
    disconnected: string;
    unknown: string;
    none: string;
    today: string;
    searchPlaceholder: string;
    noResults: string;
  };
  statuses: {
    NEW: string;
    SKIPPED: string;
    PENDING: string;
    APPLIED: string;
    FAILED: string;
    DRAFT: string;
    SENT: string;
    REJECTED: string;
  };
  sources: {
    WHATSAPP: string;
    CAREER_PAGE: string;
    EMAIL_ALERT: string;
  };
  kpis: {
    totalJobs: string;
    readyToApply: string;
    applied: string;
    avgScore: string;
    dailyCap: string;
    sentToday: string;
    totalSent: string;
    failedCount: string;
  };
  jobs: {
    pageTitle: string;
    pageSubtitle: string;
    pipelineReadiness: string;
    backendHealth: string;
    workerStatus: string;
    filterAll: string;
    viewGrid: string;
    viewTable: string;
    scoreLabel: string;
    experienceLabel: string;
    yearsSuffix: string;
    skillsLabel: string;
    sourceLabel: string;
    emailLabel: string;
    locationLabel: string;
    salaryLabel: string;
    matchReasonLabel: string;
    rawPostLabel: string;
    applyAction: string;
    viewDetail: string;
    backToJobs: string;
    emptyTitle: string;
    emptyDescription: string;
    tableColumns: {
      roleCompany: string;
      status: string;
      score: string;
      source: string;
      skills: string;
      action: string;
    };
    applyModal: {
      title: string;
      description: string;
      recipientLabel: string;
      subjectLabel: string;
      coverLetterLabel: string;
      activeResumeLabel: string;
      noActiveResumeWarning: string;
      submitLabel: string;
      submittingLabel: string;
      successMessage: string;
      errorMessage: string;
    };
  };
  applications: {
    pageTitle: string;
    pageSubtitle: string;
    capLabel: string;
    capHint: string;
    emptyTitle: string;
    emptyDescription: string;
    showBody: string;
    hideBody: string;
    errorDetails: string;
    tableColumns: {
      jobCompany: string;
      recipient: string;
      subject: string;
      status: string;
      sentAt: string;
      details: string;
    };
  };
  whatsapp: {
    pageTitle: string;
    pageSubtitle: string;
    connectionCardTitle: string;
    qrPrompt: string;
    qrUnavailable: string;
    refreshStatus: string;
    logoutWorker: string;
    channelsTitle: string;
    channelsSubtitle: string;
    channelInputPlaceholder: string;
    addChannel: string;
    saveChannels: string;
    selectedCount: string;
    emptyChannels: string;
  };
  resumes: {
    pageTitle: string;
    pageSubtitle: string;
    uploadTitle: string;
    uploadHint: string;
    choosePdf: string;
    uploading: string;
    activeBadge: string;
    setActive: string;
    previewTitle: string;
    emptyTitle: string;
    emptyDescription: string;
  };
  settings: {
    pageTitle: string;
    pageSubtitle: string;
    appearanceTitle: string;
    appearanceDescription: string;
    themeLabel: string;
    lightMode: string;
    darkMode: string;
    switchToLight: string;
    switchToDark: string;
    typographySpecimenTitle: string;
    typographySpecimenSample: string;
    languageTitle: string;
    languageDescription: string;
    currentDirectionLabel: string;
    ltrLabel: string;
    rtlLabel: string;
    diagnosticsTitle: string;
    diagnosticsDescription: string;
    storageEngineLabel: string;
    activeThemeKeyLabel: string;
    activeLocaleLabel: string;
    apiStatusLabel: string;
    workerStatusLabel: string;
  };
  states: {
    errorTitle: string;
    errorDescription: string;
    notFoundTitle: string;
    notFoundDescription: string;
    goHome: string;
    loadingPage: string;
  };
}
