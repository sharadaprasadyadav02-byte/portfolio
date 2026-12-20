package com.portfolio.model;

import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("portfolio_profiles")
public class Portfolio {
    @Id
    private String id;
    private Profile profile;
    private List<Metric> metrics;
    private List<SkillGroup> skillGroups;
    private List<Project> projects;
    private List<JourneyItem> journey;
    private Contact contact;
    private List<WorkExperience> workExperiences;
    private Integer contentVersion;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Profile getProfile() { return profile; }
    public void setProfile(Profile profile) { this.profile = profile; }
    public List<Metric> getMetrics() { return metrics; }
    public void setMetrics(List<Metric> metrics) { this.metrics = metrics; }
    public List<SkillGroup> getSkillGroups() { return skillGroups; }
    public void setSkillGroups(List<SkillGroup> skillGroups) { this.skillGroups = skillGroups; }
    public List<Project> getProjects() { return projects; }
    public void setProjects(List<Project> projects) { this.projects = projects; }
    public List<JourneyItem> getJourney() { return journey; }
    public void setJourney(List<JourneyItem> journey) { this.journey = journey; }
    public Contact getContact() { return contact; }
    public void setContact(Contact contact) { this.contact = contact; }
    public List<WorkExperience> getWorkExperiences() { return workExperiences; }
    public void setWorkExperiences(List<WorkExperience> workExperiences) { this.workExperiences = workExperiences; }
    public Integer getContentVersion() { return contentVersion; }
    public void setContentVersion(Integer contentVersion) { this.contentVersion = contentVersion; }
}
