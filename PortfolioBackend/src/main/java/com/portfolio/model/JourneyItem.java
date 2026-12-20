package com.portfolio.model;

public class JourneyItem {
    private String label;
    private String period;
    private String title;
    private String detail;

    public JourneyItem() {
    }

    public JourneyItem(String label, String period, String title, String detail) {
        this.label = label;
        this.period = period;
        this.title = title;
        this.detail = detail;
    }

    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public String getPeriod() { return period; }
    public void setPeriod(String period) { this.period = period; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDetail() { return detail; }
    public void setDetail(String detail) { this.detail = detail; }
}
