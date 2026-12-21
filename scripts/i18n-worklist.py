#!/usr/bin/env python3
# i18n work list: maps every file under app/ and components/ to its
# next-intl namespace (rules mirror i18n/EXTRACTION_GUIDE.md section 3)
# and prints a rough count of lines that look like user-visible text.
#
# Usage: python3 scripts/i18n-worklist.py .              (summary)
#        python3 scripts/i18n-worklist.py . <namespace>  (files of one namespace)
# The text-line count is a regex estimate for sizing, not a checklist.
import os, re, sys, collections
root=sys.argv[1]; os.chdir(root)
rules=[
 # (regex on path, namespace) first match wins
 (r'^components/ui/', 'SKIP-ui'),
 (r'^components/skeletons/', 'SKIP-noText'),
 (r'^app/api/', 'SKIP-api'),
 (r'^app/(serwist|\.well-known|workflows)/|^app/sw\.ts|^app/actions\.ts|^app/provider\.js|^app/header\.jsx', 'SKIP-infra'),
 (r'(^|/)loading\.tsx$', 'SKIP-noText'),
 (r'^components/locale/|^app/layout\.tsx|^app/user/layout\.tsx|^app/user/error\.tsx|^components/(app-sidebar|nav-main|nav-user|breadcrumb-nav|sidenav|doctor-role-guard|auth-check)\.tsx|/\[appointmentId\]/error\.tsx|^app/user/test-error/', 'shell'),
 (r'^app/portal/|^components/portal/', 'portal'),
 (r'^app/\(public\)/(page|_page)\.tsx|^app/\(public\)/(signup|reset)/', 'auth'),
 (r'^app/\(public\)/|^components/(siteHeader|mainNav|mobileNav|HeroSection|FeaturesSection|HowItWorksSection|CTASection|Footer|greeter|placeholder|example|component-example|brand/)', 'marketing'),
 (r'^components/offline/|^components/pwa/', 'offline'),
 (r'^app/user/page\.tsx|^components/dashboard/|^components/(stats|GenderDistributionChart)', 'dashboard'),
 (r'/vaccines/|add-vaccines|^components/(addVaccineForm|editVaccinationRecordForm|vaccine|printVaccines|updateDoctorVaccines|deleteVaccinComponent|patient/vaccin)', 'vaccines'),
 (r'^app/user/telehealth/|^components/telehealth/', 'telehealth'),
 (r'scrybegpt|^components/(chat-component|chat-component1|chat-growth-chart|ai-elements/)|^components/patient/scrybe-input', 'scrybegpt'),
 (r'^app/user/settings/|^components/whatsapp/', 'settings'),
 (r'^app/user/(transactions|pricing)/|/receipts/|^components/(receipt|printReceipt|editReceipt|addServiceForm|editServiceForm|deleteServiceComponent|subscription-|upgrade-modal|billing/)', 'billing'),
 (r'^app/user/(profile|edit-profile|logo-lab)/|^components/(editDoctor|addProfileDocument|doctor\.jsx)', 'profile'),
 (r'/charts/|^components/(chart|printCharts|chartsNav|chartShad|chartPrint|patient/chart-)', 'charts'),
 (r'/reports/|^components/(createReport|editReport|reportItem|reportList|printReport|editor)', 'reports'),
 (r'/(prescriptions|add-prescription|print-prescription)/|^components/addPrescriptions', 'prescriptions'),
 (r'^app/user/labs/|/labs/|/(add-exams|print-exams)/|^components/(addExams|lab/)', 'labs'),
 (r'/\[appointmentId\]/|/add-record/|^components/(add-appointment|addAppointment|edit-appointment|appointment|appointmentList|appointmentPageComponent|appointments|addRecommendation|printAppointment|uploadedFile|fileUpload|patient/(record-list|delete-appointment|active-clinical))', 'appointments'),
 (r'^app/user/(patients|add-patient)/|^components/(patientList|editPatient|patientPage|search|patient/)', 'patients'),
 (r'^components/(print|printHeader|printHeaderVax|preview)\.tsx', 'print'),
]
pat_str=re.compile(r'>\s*[A-Za-z][^<>{}]*[a-z][^<>{}]*<|(placeholder|title|alt|aria-label|label|description)=\s*["\'][^"\']*[A-Za-z]{2}|toast\.(success|error|info|warning)\(\s*["\'`]|\.(min|max|email|nonempty|refine)\([^)]*["\'][A-Z]|["\'][A-Z][a-z]+( [a-zA-Z]+){1,}[.!?]?["\']')
# JSX text alone on its line: `            Some words here`
pat_bare=re.compile(r"^\s+[A-Z][a-z]+( [A-Za-z0-9'’.!?&;:,-]+)+\s*$")
counts=collections.OrderedDict(); strs=collections.Counter(); files=collections.defaultdict(list)
for base in ['app','components']:
    for d,_,fs in os.walk(base):
        for f in fs:
            if not re.search(r'\.(tsx?|jsx?)$',f): continue
            p=os.path.join(d,f)
            ns='UNMAPPED'
            for rx,n in rules:
                if re.search(rx,p): ns=n; break
            txt=open(p,errors='ignore').read()
            n=0
            for line in txt.splitlines():
                if 'console.' in line or line.lstrip().startswith(('import ','//','*')):
                    continue
                line=re.sub(r'className=("[^"]*"|\{[^}]*\})','',line)
                if pat_str.search(line) or pat_bare.match(line):
                    n+=1
            counts[ns]=counts.get(ns,0)+1; strs[ns]+=n; files[ns].append((p,n))
tot=0
for ns in sorted(counts):
    tot+=counts[ns]
    withtext=sum(1 for _,n in files[ns] if n>0)
    print(f"{ns:22} files={counts[ns]:4} with_text={withtext:4} approx_strings={strs[ns]:5}")
print("total",tot)
if len(sys.argv)>2:
    for p,n in sorted(files[sys.argv[2]]): print(n,p)
