
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List
import re


app = FastAPI(
    title="BRIEFREADY API",
    description="Adaptive project brief analysis platform",
    version="0.3.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://briefready-virid-one.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------
# REQUEST AND RESPONSE MODELS
# --------------------------------

class AnalysisRequest(BaseModel):
    project_request: str = Field(
        min_length=15,
        max_length=10000
    )


class ProjectAnalysis(BaseModel):
    objective: str
    target_users: List[str]
    features: List[str]
    constraints: List[str]
    deliverables: List[str]
    missing_information: List[str]
    questions: List[str]
    completeness_score: int
    generated_brief: str


# --------------------------------
# EXTRACTION HELPERS
# --------------------------------

def split_sentences(text: str) -> List[str]:
    return [
        sentence.strip()
        for sentence in re.split(r"(?<=[.!?])\s+", text)
        if sentence.strip()
    ]


def matches(text: str, pattern: str) -> bool:
    return bool(re.search(pattern, text, re.I))


def extract_matches(text: str, patterns: dict) -> List[str]:
    return [
        label
        for label, pattern in patterns.items()
        if matches(text, pattern)
    ]


# --------------------------------
# PROJECT CATEGORY DETECTION
# --------------------------------

def detect_category(text: str) -> str:

    categories = {
        "ecommerce": (
            r"\be-commerce\b|\becommerce\b|\bonline store\b|"
            r"\bonline shopping\b|\bshopping platform\b"
        ),

        "healthcare": (
            r"\bhospital\b|\bhealthcare\b|\bmedical\b|"
            r"\bpatient\b|\bdoctor\b|\bclinic\b"
        ),

        "education": (
            r"\beducation\b|\be-learning\b|\belearning\b|"
            r"\bschool\b|\bcollege\b|\bstudent\b|\bcourse\b"
        ),

        "booking": (
            r"\bbooking\b|\breservation\b|\bappointment\b|"
            r"\bscheduling system\b"
        ),

        "marketplace": (
            r"\bmarketplace\b|\bbuyer\b|\bseller\b|"
            r"\bservice provider\b|\bvendors?\b"
        ),

        "finance": (
            r"\bfinance\b|\bbanking\b|\bfinancial\b|"
            r"\btransactions?\b|\binvestment\b"
        ),

        "social": (
            r"\bsocial media\b|\bsocial networking\b|"
            r"\bcommunity platform\b|\bchat application\b"
        )
    }

    for category, pattern in categories.items():
        if matches(text, pattern):
            return category

    return "general"


# --------------------------------
# PROJECT ANALYSIS
# --------------------------------

def analyze_project(project_request: str) -> dict:

    text = project_request.strip()
    sentences = split_sentences(text)
    lower_text = text.lower()

    objective = (
        sentences[0] if sentences else "Not clearly defined"
    )

    category = detect_category(text)

    # 1. TARGET USERS

    user_patterns = {
        "College students": r"\bcollege students?\b",
        "Students": r"\bstudents?\b",
        "Teachers": r"\bteachers?\b",
        "Farmers": r"\bfarmers?\b",
        "Doctors": r"\bdoctors?\b",
        "Patients": r"\bpatients?\b",
        "Customers": r"\bcustomers?\b",
        "Employees": r"\bemployees?\b",
        "Businesses": r"\bbusinesses\b",
        "Administrators": r"\badministrators?\b",
        "Parents": r"\bparents?\b",
        "Sellers": r"\bsellers?\b",
        "Buyers": r"\bbuyers?\b",
        "Job seekers": r"\bjob seekers?\b",
    }

    target_users = extract_matches(text, user_patterns)

    if "College students" in target_users:
        target_users = [
            user for user in target_users
            if user != "Students"
        ]

    # 2. FEATURES

    feature_patterns = {
        "User registration": r"\bregister\b|\bregistration\b|\bsign[\s-]?up\b",
        "User login": r"\blogin\b|\blog[\s-]?in\b|\bsign[\s-]?in\b",
        "Search": r"\bsearch\b|\bfind\b",
        "Application tracking": r"\btrack applications?\b",
        "Notifications": r"\bnotifications?\b|\balerts?\b",
        "Reminders": r"\breminders?\b",
        "Dashboard": r"\bdashboard\b",
        "Online booking": r"\bbooking\b|\bappointments?\b|\breservations?\b",
        "Payments": r"\bpayments?\b|\bcheckout\b",
        "Chatbot": r"\bchatbot\b|\bchat bot\b",
        "File upload": r"\bupload\b|\bfile sharing\b",
        "Reports": r"\breports?\b",
        "Recommendations": r"\brecommendations?\b",
        "Analytics": r"\banalytics\b",
        "Profile management": r"\bprofile\b|\baccount management\b",
        "Reviews and ratings": r"\breviews?\b|\bratings?\b",
        "Order management": r"\border management\b|\btrack orders?\b",
        "Location services": r"\blocation\b|\bnearby\b|\bgps\b",
        "Messaging": r"\bmessages?\b|\bmessaging\b|\blive chat\b",
        "Document management": r"\bdocument management\b|\bmedical records?\b",
    }

    features = extract_matches(text, feature_patterns)

    # 3. CONSTRAINTS

    constraint_patterns = {
        "Mobile device support": r"\bmobile devices?\b|\bmobile-friendly\b|\bresponsive\b",
        "Web-based platform": r"\bweb application\b|\bweb app\b|\bwebsite\b",
        "Android support": r"\bandroid\b",
        "iOS support": r"\bios\b",
        "Offline functionality": r"\boffline\b",
        "Multilingual support": r"\bmultilingual\b|\bmultiple languages\b",
        "Security requirement": r"\bsecure\b|\bsecurity\b|\bprivacy\b",
        "Budget limitation": r"\bbudget\b|\bcost limit\b",
        "Deadline requirement": r"\bdeadline\b|\bwithin \d+ days?\b",
        "Cloud-based system": r"\bcloud\b",
    }

    constraints = extract_matches(text, constraint_patterns)

    # 4. DELIVERABLES

    deliverable_patterns = {
        "Web application": r"\bweb application\b|\bweb app\b|\bwebsite\b",
        "Mobile application": r"\bmobile app\b|\bmobile application\b",
        "Working prototype": r"\bprototype\b",
        "API": r"\bapi\b",
        "Working demo": r"\bworking demo\b|\bdemonstration\b",
        "Software system": r"\bsoftware system\b|\bsystem\b",
    }

    deliverables = extract_matches(text, deliverable_patterns)

    # --------------------------------
    # 5. ADAPTIVE REQUIREMENT CHECKS
    # --------------------------------

    checks = []
    missing_information = []
    questions = []

    def add_check(label, pattern, question):
        if matches(text, pattern):
            checks.append(True)
        else:
            checks.append(False)
            missing_information.append(label)
            questions.append(question)

    # Universal checks

    add_check(
        "Target users",
        r"\b(students?|teachers?|farmers?|doctors?|patients?|customers?|"
        r"employees?|businesses|administrators?|parents?|sellers?|"
        r"buyers?|users?|job seekers?)\b",
        "Who are the primary users of this system?"
    )

    add_check(
        "Core features",
        r"\b(register|registration|login|search|booking|appointment|"
        r"payment|notification|dashboard|tracking|upload|chatbot|"
        r"analytics|management|recommendation|feature)\b",
        "What are the essential features this system must provide?"
    )

    add_check(
        "Expected deliverable",
        r"\b(website|web app|web application|mobile app|"
        r"mobile application|prototype|software system|api|demo)\b",
        "What should the final deliverable be?"
    )

    add_check(
        "Project timeline",
        r"\b(deadline|timeline|within \d+ days?|within \d+ weeks?|"
        r"within \d+ months?|by \w+ \d{1,2}|by \d{4})\b",
        "What is the expected development timeline?"
    )

    # --------------------------------
    # 6. CATEGORY-SPECIFIC QUESTIONS
    # --------------------------------

    domain_checks = {

        "ecommerce": [
            (
                "Payment methods",
                r"\b(payment methods?|upi|credit card|debit card|"
                r"net banking|cash on delivery|cod|payment gateway)\b",
                "Which payment methods should the platform support?"
            ),
            (
                "Order fulfilment",
                r"\b(delivery|shipping|pickup|collection|"
                r"logistics|fulfilment)\b",
                "How should orders be delivered or fulfilled?"
            ),
            (
                "Product management",
                r"\b(inventory|stock management|product catalogue|"
                r"product management)\b",
                "How should products and inventory be managed?"
            )
        ],

        "healthcare": [
            (
                "Appointment workflow",
                r"\b(book|booking|appointment|schedule|"
                r"reschedule|cancellation)\b",
                "How should patients book, reschedule, or cancel appointments?"
            ),
            (
                "Medical data handling",
                r"\b(medical records?|health records?|patient records?|"
                r"medical history|health data)\b",
                "What patient information needs to be stored and managed?"
            ),
            (
                "Healthcare access",
                r"\b(doctor|physician|specialist|hospital staff|"
                r"medical staff)\b",
                "Which healthcare professionals or staff members need access?"
            )
        ],

        "education": [
            (
                "Learning content",
                r"\b(courses?|lessons?|study materials?|syllabus|"
                r"learning materials?|lectures?)\b",
                "What learning materials or academic content should be provided?"
            ),
            (
                "Assessment",
                r"\b(exams?|quizzes?|tests?|assignments?|"
                r"evaluations?|assessments?)\b",
                "Should the platform include tests, assignments, or assessments?"
            ),
            (
                "User roles",
                r"\b(teachers?|faculty|instructors?|administrators?|"
                r"student login|separate roles?)\b",
                "Which roles should have separate access and permissions?"
            )
        ],

        "booking": [
            (
                "Availability management",
                r"\b(availability|available slots?|time slots?|"
                r"calendar|scheduling)\b",
                "How should availability and booking time slots be managed?"
            ),
            (
                "Cancellation policy",
                r"\b(cancel|cancellation|reschedule|refund)\b",
                "What should happen when a booking is cancelled or rescheduled?"
            )
        ],

        "marketplace": [
            (
                "Participant verification",
                r"\b(verification|verified|kyc|identity check|"
                r"authentication)\b",
                "How should buyers, sellers, or service providers be verified?"
            ),
            (
                "Transaction workflow",
                r"\b(payment|commission|transaction|checkout|"
                r"order processing)\b",
                "How should transactions between participants be handled?"
            )
        ],

        "finance": [
            (
                "Transaction security",
                r"\b(encryption|two-factor|2fa|multi-factor|"
                r"secure transaction|authentication)\b",
                "What security and authentication measures are required?"
            ),
            (
                "Transaction records",
                r"\b(transaction history|statements?|receipts?|"
                r"transaction records?)\b",
                "Should users be able to view and download transaction records?"
            )
        ],

        "social": [
            (
                "Content moderation",
                r"\b(moderation|report content|block users?|"
                r"community guidelines|admin review)\b",
                "How should inappropriate content and user reports be handled?"
            ),
            (
                "Privacy controls",
                r"\b(privacy settings?|private account|"
                r"visibility controls?|user permissions?)\b",
                "What privacy controls should users have?"
            )
        ]
    }

    for label, pattern, question in domain_checks.get(category, []):
        add_check(label, pattern, question)

    # --------------------------------
    # 7. COMPLETENESS SCORE
    # --------------------------------

    total_checks = len(checks)
    completed_checks = sum(checks)

    completeness_score = (
        round((completed_checks / total_checks) * 100)
        if total_checks else 0
    )

    # Keep the question list focused.
    # Show no more than five highest-priority questions.
    questions = questions[:5]
    missing_information = missing_information[:5]

    # --------------------------------
    # 8. GENERATED PROJECT BRIEF
    # --------------------------------

    generated_brief = f"""
PROJECT OBJECTIVE
{objective}

PROJECT CATEGORY
{category.title()}

TARGET USERS
{chr(10).join(target_users) if target_users else "To be confirmed"}

CORE FEATURES
{chr(10).join(features) if features else "To be defined"}

CONSTRAINTS
{chr(10).join(constraints) if constraints else "To be confirmed"}

EXPECTED DELIVERABLES
{chr(10).join(deliverables) if deliverables else "To be confirmed"}

UNRESOLVED INFORMATION
{chr(10).join(missing_information) if missing_information else "No gaps identified by the current checks."}
""".strip()

    return {
        "objective": objective,
        "target_users": target_users,
        "features": features,
        "constraints": constraints,
        "deliverables": deliverables,
        "missing_information": missing_information,
        "questions": questions,
        "completeness_score": completeness_score,
        "generated_brief": generated_brief
    }


# --------------------------------
# API ROUTES
# --------------------------------

@app.get("/")
async def root():
    return {
        "message": "Welcome to BRIEFREADY API",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "briefready-api",
        "version": "0.3.0"
    }


@app.post("/analyze", response_model=ProjectAnalysis)
async def analyze(request: AnalysisRequest):
    return analyze_project(request.project_request)
