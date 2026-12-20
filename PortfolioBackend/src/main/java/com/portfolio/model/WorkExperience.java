package com.portfolio.model;

public class WorkExperience {
    private String companyName;
    private String location;
    private String role;
    private String joinedFrom;
    private String workedTill;

    public WorkExperience() {
    }

    public WorkExperience(String companyName, String location, String role, String joinedFrom, String workedTill) {
        this.companyName = companyName;
        this.location = location;
        this.role = role;
        this.joinedFrom = joinedFrom;
        this.workedTill = workedTill;
    }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getJoinedFrom() { return joinedFrom; }
    public void setJoinedFrom(String joinedFrom) { this.joinedFrom = joinedFrom; }
    public String getWorkedTill() { return workedTill; }
    public void setWorkedTill(String workedTill) { this.workedTill = workedTill; }
}
