package com.portfolio.model;

import java.util.List;

public class SkillGroup {
    private String title;
    private List<String> skills;

    public SkillGroup() {
    }

    public SkillGroup(String title, List<String> skills) {
        this.title = title;
        this.skills = skills;
    }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public List<String> getSkills() { return skills; }
    public void setSkills(List<String> skills) { this.skills = skills; }
}
