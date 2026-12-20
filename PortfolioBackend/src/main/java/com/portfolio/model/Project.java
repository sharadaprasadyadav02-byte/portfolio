package com.portfolio.model;

import java.util.List;

public class Project {
    private String id;
    private String name;
    private String companyName;
    private String joinedFrom;
    private String workedTill;
    private String category;
    private String duration;
    private String teamSize;
    private String role;
    private List<String> environment;
    private String summary;
    private String problem;
    private List<String> personalContribution;
    private List<String> technologiesUsed;
    private String businessResult;
    private List<String> impact;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getJoinedFrom() { return joinedFrom; }
    public void setJoinedFrom(String joinedFrom) { this.joinedFrom = joinedFrom; }
    public String getWorkedTill() { return workedTill; }
    public void setWorkedTill(String workedTill) { this.workedTill = workedTill; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getDuration() { return duration; }
    public void setDuration(String duration) { this.duration = duration; }
    public String getTeamSize() { return teamSize; }
    public void setTeamSize(String teamSize) { this.teamSize = teamSize; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public List<String> getEnvironment() { return environment; }
    public void setEnvironment(List<String> environment) { this.environment = environment; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public String getProblem() { return problem; }
    public void setProblem(String problem) { this.problem = problem; }
    public List<String> getPersonalContribution() { return personalContribution; }
    public void setPersonalContribution(List<String> personalContribution) { this.personalContribution = personalContribution; }
    public List<String> getTechnologiesUsed() { return technologiesUsed; }
    public void setTechnologiesUsed(List<String> technologiesUsed) { this.technologiesUsed = technologiesUsed; }
    public String getBusinessResult() { return businessResult; }
    public void setBusinessResult(String businessResult) { this.businessResult = businessResult; }
    public List<String> getImpact() { return impact; }
    public void setImpact(List<String> impact) { this.impact = impact; }
}
