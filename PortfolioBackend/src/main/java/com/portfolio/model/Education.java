package com.portfolio.model;

public class Education {
    private String degree;
    private String institute;
    private String period;

    public Education() {
    }

    public Education(String degree, String institute, String period) {
        this.degree = degree;
        this.institute = institute;
        this.period = period;
    }

    public String getDegree() { return degree; }
    public void setDegree(String degree) { this.degree = degree; }
    public String getInstitute() { return institute; }
    public void setInstitute(String institute) { this.institute = institute; }
    public String getPeriod() { return period; }
    public void setPeriod(String period) { this.period = period; }
}
