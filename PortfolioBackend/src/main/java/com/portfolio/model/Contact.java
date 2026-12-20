package com.portfolio.model;

import java.util.List;

public class Contact {
    private List<ContactMethod> mobileNumbers;
    private List<ContactMethod> emails;
    private List<Address> addresses;
    private List<ContactLink> profileLinks;
    private List<ContactLink> runningProjectLinks;

    public List<ContactMethod> getMobileNumbers() { return mobileNumbers; }
    public void setMobileNumbers(List<ContactMethod> mobileNumbers) { this.mobileNumbers = mobileNumbers; }
    public List<ContactMethod> getEmails() { return emails; }
    public void setEmails(List<ContactMethod> emails) { this.emails = emails; }
    public List<Address> getAddresses() { return addresses; }
    public void setAddresses(List<Address> addresses) { this.addresses = addresses; }
    public List<ContactLink> getProfileLinks() { return profileLinks; }
    public void setProfileLinks(List<ContactLink> profileLinks) { this.profileLinks = profileLinks; }
    public List<ContactLink> getRunningProjectLinks() { return runningProjectLinks; }
    public void setRunningProjectLinks(List<ContactLink> runningProjectLinks) { this.runningProjectLinks = runningProjectLinks; }
}
