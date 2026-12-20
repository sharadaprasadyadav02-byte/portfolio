package com.portfolio.model;

import java.util.List;

public class Profile {
    private String name;
    private String role;
    private String location;
    private String experience;
    private String summary;
    private List<String> highlights;
    private Education education;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getExperience() { return experience; }
    public void setExperience(String experience) { this.experience = experience; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public List<String> getHighlights() { return highlights; }
    public void setHighlights(List<String> highlights) { this.highlights = highlights; }
    public Education getEducation() { return education; }
    public void setEducation(Education education) { this.education = education; }
}
