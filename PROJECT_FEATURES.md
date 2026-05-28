# Project Features and Supervisor Review Notes

## Project Title

Design and Implementation of an Offline-Enabled Decision Support System for Early Detection of Tuberculosis.

## Guideline-Aligned Project Positioning

The app should be presented as a **TB detection decision-support system**, with its detection function focused on early identification of suspected tuberculosis from patient symptom data in primary healthcare centres. This fits the guideline because the study is not trying to replace GeneXpert, sputum smear microscopy, chest X-ray, or clinician judgement. Instead, the app detects likely TB risk patterns early, classifies the patient as low, moderate, or high risk, and gives the healthcare worker clear next actions for referral, testing, follow-up, and record keeping.

Recommended wording for presentation and documentation:

> This system supports early TB detection by collecting structured symptom and risk-factor data, applying embedded diagnostic decision logic, classifying TB risk, and generating timely recommendations for confirmatory testing and referral in offline primary healthcare settings.

## What Makes the Project Strong

- It directly addresses the guideline problem: delayed TB detection in Nigerian primary healthcare centres with unreliable internet and limited diagnostics.
- It implements a complete software artifact, not just a UI prototype.
- It combines health informatics, local database design, rule-based intelligence, synchronization, and evaluation metrics.
- It is interpretable: every TB risk result includes reasons, red flags, urgency, and recommended checks.
- It is practical for PHCs: it works offline, stores records locally, exports CSV, and supports case follow-up.

## Core Modules

- **Symptom Data Capture:** age, sex, cough duration, TB symptoms, exposure, HIV status, prior TB, and notes.
- **Decision Support Engine:** guideline-based scoring and classification into low, moderate, and high risk.
- **Case Lifecycle:** screened, referred, testing, confirmed, treatment started, closed.
- **Follow-up Queue:** highlights clients due for review based on urgency.
- **Offline Storage:** SQLite on-device database.
- **Data Security:** encryption of patient code and notes.
- **Synchronization:** syncs with a Node.js server; server supports MongoDB Atlas when configured.
- **Reporting:** trend chart, high-risk rate, follow-up counts, CSV export, and model evaluation metrics.
- **Automated Testing:** Playwright e2e coverage for the main workflow.

## Guideline Requirements Covered

- **Early TB detection:** captures TB symptoms and risk factors, then generates an automated TB risk classification.
- **Symptom-based data collection:** records age, sex, cough duration, fever, night sweats, weight loss, chest pain, fatigue, hemoptysis, TB contact, HIV status, prior TB, and notes.
- **Rule-based diagnostic logic:** uses interpretable if-then scoring to support low, moderate, and high TB risk classification.
- **Offline-capable DSS:** stores records locally using SQLite and keeps the diagnostic logic embedded inside the app.
- **Primary healthcare suitability:** supports simple workflows for CHEWs, nurses, community health officers, and facility staff.
- **Evaluation:** reports accuracy, sensitivity, specificity, and validation case count.
- **Data protection:** encrypts sensitive patient fields and supports anonymized patient codes.
- **Program monitoring:** provides trends, high-risk rate, follow-up queue, exports, and sync readiness.

## Evaluation Evidence

The Reports screen includes an embedded validation summary:

- Accuracy
- Sensitivity
- Specificity
- Number of validation cases

This supports the guideline section requiring evaluation of diagnostic logic using standard metrics.

## Recommended Improvements for a Stronger Final Year Project

### 1. Make the Diagnosis Engine More Convincing

The current engine is a good start, but it should be expanded from a simple symptom score into a clearer **TB detection rule engine**. Recommended additions:

- Add named diagnostic rules, for example: persistent cough rule, HIV/TB rule, contact investigation rule, child risk rule, hemoptysis urgent rule, and previous TB/drug-resistance suspicion rule.
- Show which rules were triggered on the result screen, not only the final score.
- Add a model version such as `TB Detection Rule Engine v2.0` for academic credibility.
- Separate output into detection categories: low TB likelihood, presumptive TB, high-risk presumptive TB, urgent review, and follow-up required.
- Keep the score, but make it secondary to the clinical interpretation and recommended action.

### 2. Add More Clinically Relevant Detection Fields

To make the system feel less basic and more suitable for TB detection, add more structured fields:

- Sputum production.
- Loss of appetite.
- Shortness of breath.
- Diabetes status.
- Smoking history.
- Malnutrition or low BMI.
- Pregnancy status where applicable.
- Prison, mining, or crowded living exposure.
- Household contact with TB patient.
- Previous TB treatment outcome.
- Availability of confirmatory tests: GeneXpert, sputum smear microscopy, chest X-ray.

These fields support the guideline's emphasis on collecting and analyzing TB-related symptom data and risk factors from primary healthcare settings.

### 3. Improve the Result Screen

The result screen should feel like the main diagnostic decision-support output. Recommended sections:

- TB detection category.
- Risk score and risk level.
- Triggered rules.
- Symptom evidence summary.
- Red flags.
- Recommended confirmatory test.
- Referral advice.
- Follow-up deadline.
- Infection-control advice, such as cough etiquette and masking where available.
- Printable or shareable referral summary.

### 4. Strengthen Model Evaluation

The guideline expects diagnostic performance evaluation. The app should move beyond a small embedded validation set:

- Add CSV import for validation cases.
- Show confusion matrix: true positive, true negative, false positive, false negative.
- Add PPV, NPV, and ROC-AUC where data permits.
- Record validation dataset size and date.
- Compare rule-based logic with a simple ML model if anonymized data is available.
- Add a short explanation of how sensitivity and specificity support early TB detection.

### 5. Add Machine Learning as a Research Extension

If there is enough anonymized patient symptom data, add an optional ML module:

- Train Decision Tree, Logistic Regression, and Random Forest models outside the mobile app using Python/scikit-learn.
- Compare the ML models against the rule-based engine.
- Keep the rule-based engine as the default in-app model because it is interpretable and works offline.
- Use the ML result as evidence for the research chapter, even if the deployed app uses rule-based logic.

### 6. Improve Reports for Public Health Monitoring

The Reports screen can better reflect the public-health angle in the guideline:

- Total presumptive TB cases.
- High-risk detection rate.
- Referral completion rate.
- Testing pending count.
- Confirmed cases after referral.
- Follow-up overdue count.
- Weekly and monthly detection trends.
- Exportable summary for facility reporting.

### 7. Add Usability Evidence

To satisfy the guideline's usability requirement:

- Add a simple in-app feedback form for healthcare workers.
- Use a System Usability Scale (SUS) questionnaire.
- Report average usability score.
- Track task completion time for creating a screening.
- Record common user difficulties from testing sessions.

## Suggested Demo Flow

1. Open the app and show the welcome screen.
2. Start a screening.
3. Enter a patient with cough of 4 weeks, fever, weight loss, or TB contact.
4. Show the TB detection category, triggered diagnostic rules, risk score, red flags, guidance, and recommended checks.
5. Mark the case as referred or testing and explain how this supports early detection and follow-up.
6. Open Reports and show detection trends, high-risk rate, follow-up queue, and evaluation metrics.
7. Show offline history, encrypted local storage, and CSV export.
8. Show server `/storage` endpoint and explain optional central sync for program monitoring.

## Recommended Implementation Priority

1. Upgrade the risk engine into named TB detection rules.
2. Add more clinical and risk-factor fields to the screening form.
3. Redesign the result screen around detection category, triggered rules, and next actions.
4. Expand the evaluation screen with confusion matrix, PPV, NPV, and validation dataset size.
5. Add CSV-based validation data import or a larger local validation dataset.
6. Add usability testing evidence for healthcare workers.

## Future Research Extensions

- Train a supervised machine learning model from anonymized PHC records.
- Compare rule-based and ML models using accuracy, sensitivity, specificity, PPV, NPV, and ROC-AUC.
- Add role-based access for CHEWs, nurses, facility managers, and data officers.
- Add geospatial cluster analysis for high-risk screenings.
- Conduct user acceptance testing with healthcare workers using SUS or a structured usability questionnaire.
