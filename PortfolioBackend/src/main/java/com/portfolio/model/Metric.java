package com.portfolio.model;

public class Metric {
    private String label;
    private String value;

    public Metric() {
    }

    public Metric(String label, String value) {
        this.label = label;
        this.value = value;
    }

    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public String getValue() { return value; }
    public void setValue(String value) { this.value = value; }
}
