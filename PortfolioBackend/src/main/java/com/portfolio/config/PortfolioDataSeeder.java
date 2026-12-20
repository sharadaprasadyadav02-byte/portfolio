package com.portfolio.config;

import com.portfolio.model.Address;
import com.portfolio.model.Contact;
import com.portfolio.model.ContactLink;
import com.portfolio.model.ContactMethod;
import com.portfolio.model.Education;
import com.portfolio.model.JourneyItem;
import com.portfolio.model.Metric;
import com.portfolio.model.Portfolio;
import com.portfolio.model.Profile;
import com.portfolio.model.Project;
import com.portfolio.model.SkillGroup;
import com.portfolio.model.WorkExperience;
import com.portfolio.repository.PortfolioRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/**
 * Seeds the portfolio document on first start.
 *
 * When the seeded content changes, bump {@link #CONTENT_VERSION}. On the next start the
 * existing MongoDB document gets the new profile, metrics, skills, projects, journey and
 * work experiences. The contact block is only replaced when the stored version is older than
 * {@link #CONTACT_VERSION}, so manual edits in the database survive normal content upgrades.
 */
@Component
public class PortfolioDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(PortfolioDataSeeder.class);

    static final int CONTENT_VERSION = 5;

    /** Version 5 removed private details (home address, second phone and email) from the public contact block. */
    static final int CONTACT_VERSION = 5;

    private final PortfolioRepository portfolioRepository;

    public PortfolioDataSeeder(PortfolioRepository portfolioRepository) {
        this.portfolioRepository = portfolioRepository;
    }

    @Override
    public void run(String... args) {
        Portfolio portfolio = portfolioRepository.findAll().stream().findFirst().orElse(null);

        if (portfolio == null) {
            portfolio = new Portfolio();
            applyContent(portfolio);
            portfolio.setContact(defaultContact());
            portfolioRepository.save(portfolio);
            log.info("Seeded portfolio content version {}", CONTENT_VERSION);
            return;
        }

        Integer version = portfolio.getContentVersion();
        boolean outdated = version == null || version < CONTENT_VERSION;
        if (outdated) {
            if (version == null || version < CONTACT_VERSION || portfolio.getContact() == null) {
                portfolio.setContact(defaultContact());
            }
            applyContent(portfolio);
            portfolioRepository.save(portfolio);
            log.info("Upgraded portfolio content from version {} to {}", version, CONTENT_VERSION);
        } else if (portfolio.getContact() == null) {
            portfolio.setContact(defaultContact());
            portfolioRepository.save(portfolio);
        }
    }

    private void applyContent(Portfolio portfolio) {
        portfolio.setProfile(profile());
        portfolio.setMetrics(metrics());
        portfolio.setSkillGroups(skillGroups());
        portfolio.setProjects(projects());
        portfolio.setJourney(journey());
        portfolio.setWorkExperiences(workExperiences());
        portfolio.setContentVersion(CONTENT_VERSION);
    }

    private Profile profile() {
        Profile profile = new Profile();
        profile.setName("Sharada Prasad");
        profile.setRole("Java Backend Developer");
        profile.setLocation("Gurugram, Haryana");
        profile.setExperience("5 years");
        profile.setSummary("Java Backend Developer with 5 years of building Spring Boot REST APIs, microservices and "
                + "automation products for enterprise clients. Now building fleet telematics and live video at "
                + "Binary Semantics; former Technical Lead at HCLTech. I take features from "
                + "requirement to production with clean, tested and fast code.");
        profile.setHighlights(List.of(
                "Backend that scales: Spring Boot REST APIs, microservices migration, Hibernate and solid database design.",
                "Faster systems: Around 10% performance gain on a finance product using SOLID design, stored procedures and triggers.",
                "Automation expert: Built email, OCR and timesheet automation with Google OCR, AWS S3, JavaMail and Apache POI.",
                "Lead and deliver: Technical Lead experience, code reviews, JUnit testing and full SDLC ownership with client calls."
        ));
        profile.setEducation(new Education(
                "B.Tech in Computer Science & Engineering",
                "Krishna Engineering College (KEC)",
                "2015 - 2019"
        ));
        return profile;
    }

    private List<Metric> metrics() {
        return List.of(
                new Metric("Years of experience", "5"),
                new Metric("Enterprise projects", "6"),
                new Metric("Performance gain delivered", "10%"),
                new Metric("Current role", "Java Backend Developer · Binary Semantics")
        );
    }

    private List<SkillGroup> skillGroups() {
        return List.of(
                new SkillGroup("Core Backend", List.of("Java 8 / 11 / 17 / 21", "Spring Boot", "REST APIs", "Microservices", "Hibernate / JPA", "gRPC", "Netty")),
                new SkillGroup("Databases", List.of("MySQL", "PostgreSQL", "MongoDB Atlas", "DuckDB", "Stored Procedures", "Triggers")),
                new SkillGroup("Cloud & Integrations", List.of("AWS S3", "Google OCR", "JavaMail API", "Apache POI", "ServiceNow", "Python Dagster")),
                new SkillGroup("Frontend", List.of("React.js", "JavaScript ES6", "JSF", "PrimeFaces", "AJAX", "HTML5 / CSS3")),
                new SkillGroup("Quality & Tools", List.of("JUnit", "SOLID", "Design Patterns", "Code Review", "Maven", "Git / GitHub", "SVN", "Azure DevOps", "Agile"))
        );
    }

    private List<WorkExperience> workExperiences() {
        return List.of(
                new WorkExperience("Binary Semantics Ltd.", "Gurugram, Haryana", "Java Backend Developer", "Dec 2025", "Present"),
                new WorkExperience("HCLTech Pvt. Ltd.", "Noida, Uttar Pradesh", "Technical Lead", "Sep 2024", "Sep 2025"),
                new WorkExperience("Cognizione Consulting & Solutions Pvt. Ltd.", "New Delhi", "Software Engineer", "July 2021", "Sep 2024")
        );
    }

    private List<Project> projects() {
        return List.of(
                project(
                        "fleetrobo",
                        "FleetRobo",
                        "Binary Semantics",
                        "Microservices",
                        "Dec 2025 - Present",
                        "Around 60-70",
                        "Java Back-end Developer",
                        List.of("Java 21", "Spring Boot", "Microservices", "RestTemplate", "Netty", "MongoDB", "Postgres", "DuckDB", "DuckLake", "Python Dagster", "S3 Storage", "Azure DevOps", "GitHub"),
                        "IoT-powered fleet management, logistics tracking and video telematics platform for cargo safety and fleet efficiency.",
                        "An IoT fleet platform had to move from a monolith to microservices while keeping live tracking and logistics flows secure and scalable.",
                        List.of(
                                "Took part in planning and building the move from a monolithic backend to microservices.",
                                "Built backend parts with Java 21 and Spring Boot, connected to MongoDB, Postgres and S3 storage.",
                                "Worked on backend services for IoT telematics data and logistics tracking."
                        ),
                        "Helped turn the fleet backend into scalable microservices for logistics tracking and cargo monitoring."
                ),
                project(
                        "google-api-testing",
                        "Google Account API Testing",
                        "Google Account",
                        "API",
                        "6 Months",
                        "Around 200",
                        "Java Back-end Developer",
                        List.of("Java 8", "Spring Boot", "REST", "gRPC", "YML", "Blaze", "Guitar Test", "Critique", "CodeSearch"),
                        "Config-driven API and RPC testing for Google Account services, with auth handled through GSK and SSH extensions.",
                        "Many RPCs and APIs needed test coverage written in YML files and sent as review-ready change lists.",
                        List.of(
                                "Wrote TestGroups, Action Override and Discovery mappings in YML files.",
                                "Mapped horizontals, RPC IDs, unsupported policies and required action fields.",
                                "Ran Blaze and Guitar commands, checked generated test cases and sent change lists for review."
                        ),
                        "Made APIs and RPCs test-ready with reviewed test configs and checked test cases before release."
                ),
                project(
                        "avnet",
                        "AVNET API Implementation",
                        "AVNET",
                        "Production Support",
                        "6 Months",
                        "Around 200",
                        "Java Back-end Developer",
                        List.of("Java 8", "Spring Boot", "REST", "ServiceNow", "Web Content Management", "Full Service Portal"),
                        "Large US e-commerce platform for buying and selling electronic products.",
                        "Client tickets and live production issues needed quick fixes across WCM and FSP modules.",
                        List.of(
                                "Owned technical support for the WCM and FSP modules.",
                                "Debugged modules and fixed client tickets raised on ServiceNow.",
                                "Set up custom FSP access for users based on client tickets and meetings.",
                                "Joined client and tech calls and closed tickets after client sign-off."
                        ),
                        "Kept a live enterprise e-commerce platform stable and closed client tickets on time."
                ),
                project(
                        "reconciliare",
                        "Reconciliare Web Application",
                        "Reconciliare",
                        "Spring Boot",
                        "2 Years",
                        "21",
                        "Java Back-end Developer",
                        List.of("Java 11", "Spring Boot", "REST", "Hibernate", "MySQL", "JSF", "PrimeFaces", "ReactJS", "AJAX"),
                        "Financial controllership and operational governance web application.",
                        "The product needed new modules, faster backend, better database queries and batch processing.",
                        List.of(
                                "Designed and built SMSR modules using SOLID principles.",
                                "Improved the speed of the BAPM module.",
                                "Built the BURF bulk upload and update module from scratch.",
                                "Wrote stored procedures and triggers to cut repeated queries and network traffic.",
                                "Worked with a team of 4 developers on the BatchJob module in Agile."
                        ),
                        "Improved system performance by around 10% and reduced bug reports while delivering new finance modules."
                ),
                project(
                        "billerbox",
                        "Billerbox Web Application",
                        "Billerbox",
                        "Automation",
                        "2 Years",
                        "21",
                        "Java Back-end Developer",
                        List.of("Java 8", "Spring Boot", "REST", "Hibernate", "MySQL", "Apache POI", "Google OCR", "AWS S3", "JSF", "PrimeFaces"),
                        "Automation product that reads NLB Services timesheets and creates selected records from the data.",
                        "Manual timesheet and document work had to be automated: pick attachments, read them with OCR and build reports.",
                        List.of(
                                "Built a Java utility to pull PDF, JPG, PNG, DOCX and Excel attachments from emails.",
                                "Used iTextPDF, Aspose PDF, Apache POI (HSSF/XSSF) and ImageIO to read every format.",
                                "Connected Google OCR and AWS S3 image APIs using the Facade design pattern.",
                                "Created reports from client timesheet data with Apache POI.",
                                "Wrote JUnit tests and managed code in SVN."
                        ),
                        "Replaced manual timesheet work with automatic data extraction and report creation across many file types."
                ),
                project(
                        "robo-dt",
                        "ROBO DT Integrity Checker",
                        "ROBO DT",
                        "Automation",
                        "1 Year",
                        "21",
                        "Java Back-end Developer",
                        List.of("Java 8", "Spring Boot", "REST", "Hibernate", "MySQL", "JavaMail API", "Spring Boot Starter Mail", "JSF", "PrimeFaces"),
                        "Email integrity checker that tracks incoming emails, saves attachments in the right folders and sends auto replies.",
                        "Daily email and attachment checks were manual; they needed sorted storage and automatic mails to clients and admins.",
                        List.of(
                                "Built logic to save client emails into project-wise folders.",
                                "Created mail automation with JavaMail API and Spring Boot Starter Mail.",
                                "Built integrity check classes and PrimeFaces/AJAX pages for daily email and attachment checks.",
                                "Made class, ER and state diagrams for new and existing modules."
                        ),
                        "Gave the team daily visibility of email and attachment health and made modules easy for new joiners."
                )
        );
    }

    private Project project(
            String id,
            String name,
            String companyName,
            String category,
            String duration,
            String teamSize,
            String role,
            List<String> environment,
            String summary,
            String problem,
            List<String> personalContribution,
            String businessResult
    ) {
        Project project = new Project();
        project.setId(id);
        project.setName(name);
        project.setCompanyName(companyName);
        project.setJoinedFrom("");
        project.setWorkedTill("");
        project.setCategory(category);
        project.setDuration(duration);
        project.setTeamSize(teamSize);
        project.setRole(role);
        project.setEnvironment(environment);
        project.setTechnologiesUsed(environment);
        project.setSummary(summary);
        project.setProblem(problem);
        project.setPersonalContribution(personalContribution);
        project.setBusinessResult(businessResult);
        project.setImpact(personalContribution);
        return project;
    }

    private List<JourneyItem> journey() {
        return List.of(
                new JourneyItem("Foundation", "2015 - 2019", "B.Tech, Computer Science", "Built strong basics in programming, data structures and databases at Krishna Engineering College."),
                new JourneyItem("Software Engineer", "Jul 2021 - Sep 2024", "Cognizione Consulting & Solutions", "Built Spring Boot, Hibernate and MySQL web apps and automation tools for enterprise clients."),
                new JourneyItem("Technical Lead", "Sep 2024 - Sep 2025", "HCLTech", "Led backend delivery for enterprise clients: API work, testing, production support and code reviews."),
                new JourneyItem("Java Backend Developer", "Dec 2025 - Present", "Binary Semantics", "Building FleetRobo telematics services, a live video media server and a new fleet analytics platform."),
                new JourneyItem("Next", "Now", "Ready for my next backend role", "Looking for Java Backend Developer or Tech Lead roles in Spring Boot and microservices.")
        );
    }

    /**
     * The public contact block. Everything here is served by the API to every visitor,
     * so keep it to what should be public: one phone, one email and the city.
     */
    public static Contact defaultContact() {
        Contact contact = new Contact();
        contact.setMobileNumbers(List.of(new ContactMethod("Mobile", "7210205354")));
        contact.setEmails(List.of(new ContactMethod("Email", "shardakec180@gmail.com")));
        contact.setAddresses(List.of(new Address("Current address", "Gurugram, Haryana")));
        contact.setProfileLinks(List.of(
                new ContactLink("LinkedIn", "https://www.linkedin.com/in/sharada-prasad-yadav-42a791175/")
        ));
        contact.setRunningProjectLinks(List.of());
        return contact;
    }
}
